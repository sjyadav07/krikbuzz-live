import { useEffect, useRef, useState } from 'react';
import { buildWsUrl } from '../lib/config.js';

const MAX_BACKOFF_MS = 15_000;
const BASE_BACKOFF_MS = 1_000;
const CLIENT_PING_INTERVAL_MS = 25_000;

/**
 * Native WebSocket hook with:
 * - Zero-gap reconnect using ?since=<lastSeq>
 * - Exponential backoff with jitter
 * - Keepalive ping
 * - Automatic offline/online awareness
 */
export function useMatchSocket({ matchId, lastSeqRef, onEvent }) {
  const [status, setStatus] = useState(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connecting'
  );
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    let ws = null;
    let reconnectTimer = null;
    let pingTimer = null;
    let attempt = 0;
    let isUnmounted = false;

    const clearTimers = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (isUnmounted) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline');
        return;
      }

      attempt += 1;
      setReconnectAttempt(attempt);
      setStatus('reconnecting');

      const rawDelay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, attempt - 1));
      const jitter = Math.floor(Math.random() * 400);
      reconnectTimer = setTimeout(connect, rawDelay + jitter);
    };

    const connect = () => {
      if (isUnmounted) return;
      clearTimers();

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('offline');
        return;
      }

      const since = lastSeqRef.current || 0;
      setStatus(attempt > 0 ? 'reconnecting' : 'connecting');

      try {
        ws = new WebSocket(buildWsUrl(matchId, since));
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (isUnmounted) return;
        attempt = 0;
        setReconnectAttempt(0);
        setStatus(since > 0 ? 'catching_up' : 'live');

        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, CLIENT_PING_INTERVAL_MS);
      };

      ws.onmessage = (event) => {
        if (isUnmounted) return;
        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        if (payload.type === 'pong') return;

        if (payload.type === 'connected') {
          if ((payload.replayCount || 0) > 0) {
            setStatus('catching_up');
          } else {
            setStatus('live');
          }
        } else if (payload.type === 'scoreboard') {
          setStatus('live');
        }

        onEventRef.current?.(payload);
      };

      ws.onerror = () => {
        // onclose always follows and handles reconnect cleanly
      };

      ws.onclose = () => {
        clearTimers();
        if (isUnmounted) return;
        scheduleReconnect();
      };
    };

    const handleOnline = () => {
      attempt = 0;
      setReconnectAttempt(0);
      connect();
    };

    const handleOffline = () => {
      clearTimers();
      if (ws) {
        ws.onclose = null;
        ws.close();
        ws = null;
      }
      setStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    connect();

    return () => {
      isUnmounted = true;
      clearTimers();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [matchId, lastSeqRef]);

  return { status, reconnectAttempt };
}
