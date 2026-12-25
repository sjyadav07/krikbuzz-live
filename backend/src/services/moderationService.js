// Fast deterministic moderation + pluggable AI moderator hook (wired to Groq in Step 4).

const BLOCKED_TERMS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'motherfucker',
  'dickhead',
  'cunt',
  'slut',
  'whore',
  'nigger',
  'faggot',
  'retard',
  'kill yourself',
  'kys',
  'die you',
  'madarchod',
  'bhenchod',
  'chutiya',
  'harami',
  'gaandu',
  'randi'
];

const SPAM_PATTERNS = [
  /(.)\1{7,}/i, // e.g. "aaaaaaaa"
  /(https?:\/\/|www\.|t\.me\/|bit\.ly\/)/i, // links / spam redirects
  /(free money|buy followers|crypto scam|guaranteed win|click here now)/i
];

let aiModeratorFn = null;

export function registerAiModerator(fn) {
  if (typeof fn === 'function') {
    aiModeratorFn = fn;
  }
}

function normalizeForCheck(text) {
  return text
    .toLowerCase()
    .replace(/[0@]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[4]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/\s+/g, ' ')
    .trim();
}

export function runRuleBasedModeration(text) {
  const raw = String(text ?? '').trim();
  if (!raw) {
    return { allowed: false, reason: 'Message cannot be empty', source: 'rules' };
  }

  const normalized = normalizeForCheck(raw);

  for (const term of BLOCKED_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = term.includes(' ')
      ? new RegExp(escaped, 'i')
      : new RegExp(`\\b${escaped}\\b`, 'i');

    if (pattern.test(raw) || pattern.test(normalized)) {
      return {
        allowed: false,
        reason: 'Message blocked due to abusive or offensive language',
        source: 'rules'
      };
    }
  }

  for (const pattern of SPAM_PATTERNS) {
    if (pattern.test(raw)) {
      return {
        allowed: false,
        reason: 'Message blocked as potential spam or prohibited link',
        source: 'rules'
      };
    }
  }

  // Flag excessive shouting spam (long strings with >85% uppercase letters)
  const letters = raw.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 25) {
    const upperCount = (letters.match(/[A-Z]/g) || []).length;
    if (upperCount / letters.length > 0.9) {
      return {
        allowed: false,
        reason: 'Please avoid excessive all-caps spam',
        source: 'rules'
      };
    }
  }

  return { allowed: true, reason: null, source: 'rules' };
}

export async function moderateChatMessage(text) {
  const ruleResult = runRuleBasedModeration(text);
  if (!ruleResult.allowed) {
    return ruleResult;
  }

  if (aiModeratorFn) {
    try {
      const aiResult = await aiModeratorFn(text);
      if (aiResult && typeof aiResult.allowed === 'boolean') {
        return {
          allowed: aiResult.allowed,
          reason: aiResult.allowed
            ? null
            : aiResult.reason || 'Message flagged by AI moderation',
          source: 'ai'
        };
      }
    } catch (err) {
      console.warn('[moderation] AI moderator unavailable, relying on rule check:', err.message);
    }
  }

  return ruleResult;
}
