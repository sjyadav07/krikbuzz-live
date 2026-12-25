const rawApiBase =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  '';

export const API_BASE_URL = rawApiBase.replace(/\/$/, '');

export const DEFAULT_MATCH_ID =
  (import.meta.env.VITE_DEFAULT_MATCH_ID || 'demo').trim();

export function buildWsUrl(matchId, since = 0) {
  const configured = (import.meta.env.VITE_WS_URL || '').trim();
  let base;

  if (configured) {
    base = configured;
  } else if (API_BASE_URL) {
    const httpUrl = new URL(API_BASE_URL);
    httpUrl.protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:';
    httpUrl.pathname = '/ws';
    httpUrl.search = '';
    base = httpUrl.toString();
  } else {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    base = `${protocol}//${window.location.host}/ws`;
  }

  const url = new URL(base);
  url.searchParams.set('matchId', matchId);
  url.searchParams.set('since', String(Math.max(0, Math.floor(since || 0))));
  return url.toString();
}
