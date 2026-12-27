import { API_BASE_URL } from './config.js';

const SCORE_CACHE_KEY_PREFIX = 'krikbuzz_cached_scoreboard_';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null, retryAfterSeconds = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function saveCachedScoreboard(matchId, scoreboard) {
  try {
    localStorage.setItem(
      `${SCORE_CACHE_KEY_PREFIX}${matchId}`,
      JSON.stringify({ scoreboard, cachedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedScoreboard(matchId) {
  try {
    const raw = localStorage.getItem(`${SCORE_CACHE_KEY_PREFIX}${matchId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError('Unable to reach server. You may be offline.', {
      status: 0,
      code: 'OFFLINE'
    });
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : {};

  if (!response.ok) {
    const retryAfterHeader = Number(response.headers.get('retry-after') || 0);
    const retryAfterSeconds =
      retryAfterHeader ||
      Number(data?.details?.retryAfterSeconds || 0) ||
      0;

    throw new ApiError(data?.error || `Request failed (${response.status})`, {
      status: response.status,
      code: data?.code || 'API_ERROR',
      details: data?.details || null,
      retryAfterSeconds
    });
  }

  return data;
}

export const api = {
  // Auth
  signup: (payload) => request('/api/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  me: (token) => request('/api/auth/me', { token }),

  // Match data
  getMatches: () => request('/api/matches'),
  getScoreboard: (matchId) => request(`/api/matches/${matchId}/scoreboard`),
  getBalls: (matchId, since = 0) => request(`/api/matches/${matchId}/balls?since=${since}`),
  getSummaries: (matchId) => request(`/api/matches/${matchId}/summary`),
  getHistory: (matchId, limit = 50) =>
    request(`/api/matches/${matchId}/history?limit=${limit}`),
  getHistoryDetail: (matchId, cycle) =>
    request(`/api/matches/${matchId}/history/${cycle}`),

  // Predictions & leaderboard
  submitPrediction: (matchId, payload, token) =>
    request(`/api/matches/${matchId}/predictions`, { method: 'POST', body: payload, token }),
  getMyPredictions: (matchId, token) =>
    request(`/api/matches/${matchId}/predictions/me`, { token }),
  getLeaderboard: (matchId) => request(`/api/matches/${matchId}/leaderboard`),

  // Chat
  getChat: (matchId, limit = 60) => request(`/api/matches/${matchId}/chat?limit=${limit}`),
  postChat: (matchId, text, token) =>
    request(`/api/matches/${matchId}/chat`, { method: 'POST', body: { text }, token }),
  deleteChat: (matchId, messageId, token) =>
    request(`/api/matches/${matchId}/chat/${messageId}`, { method: 'DELETE', token }),

  // AI Ask the Match
  askMatch: (matchId, question, token) =>
    request(`/api/matches/${matchId}/ask`, { method: 'POST', body: { question }, token }),

  // Admin simulator controls
  simulate: (matchId, payload, token) =>
    request(`/api/matches/${matchId}/simulate`, { method: 'POST', body: payload, token })
};
