import { env } from '../config/env.js';

const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_TIMEOUT_MS = 6_000;
const DEFAULT_RETRIES = 1;

export function isGroqConfigured() {
  return Boolean(env.GROQ_API_KEY && env.GROQ_API_KEY.trim().length > 0);
}

export function getGroqModel() {
  return (env.GROQ_MODEL || 'llama-3.1-8b-instant').trim();
}

function sleep(ms) {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    if (typeof t.unref === 'function') t.unref();
  });
}

function isRetryableStatus(status) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

/**
 * Safe, non-throwing Groq Chat Completions wrapper with timeout and retry.
 * Never crashes the server if GROQ_API_KEY is missing, invalid, or rate-limited.
 */
export async function callGroqChat({
  messages,
  temperature = 0.3,
  maxTokens = 200,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  retries = DEFAULT_RETRIES,
  jsonMode = false
}) {
  if (!isGroqConfigured()) {
    return { ok: false, reason: 'GROQ_NOT_CONFIGURED', content: null };
  }

  const body = {
    model: getGroqModel(),
    messages,
    temperature,
    max_tokens: maxTokens
  };

  if (jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const maxAttempts = Math.max(1, 1 + retries);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.GROQ_API_KEY.trim()}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timer);

      if (!response.ok) {
        const retryable = isRetryableStatus(response.status);
        if (retryable && attempt < maxAttempts) {
          const backoffMs = 250 * attempt + Math.floor(Math.random() * 150);
          await sleep(backoffMs);
          continue;
        }
        return {
          ok: false,
          reason: `GROQ_HTTP_${response.status}`,
          content: null
        };
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim() || '';

      if (!content) {
        return { ok: false, reason: 'GROQ_EMPTY_RESPONSE', content: null };
      }

      return { ok: true, content, model: data?.model || getGroqModel() };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err?.name === 'AbortError';

      if (attempt < maxAttempts) {
        const backoffMs = 250 * attempt + Math.floor(Math.random() * 150);
        await sleep(backoffMs);
        continue;
      }

      return {
        ok: false,
        reason: isTimeout ? 'GROQ_TIMEOUT' : `GROQ_NETWORK_ERROR`,
        content: null
      };
    }
  }

  return { ok: false, reason: 'GROQ_UNKNOWN_ERROR', content: null };
}

export function safeParseJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  try {
    return JSON.parse(text);
  } catch {
    // Attempt extracting the first JSON object if wrapped in markdown fences
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}
