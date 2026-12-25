import { WebSocketServer, WebSocket } from 'ws';
import { Ball, Match } from '../models/index.js';
import { computeScoreboard, serializeBall } from './scoreboardEngine.js';
import { publishMatchEvent, getPubSubStatus } from './pubsub.js';

const HEARTBEAT_INTERVAL_MS = 30_000;

let wss = null;
let heartbeatTimer = null;

// Map<matchId, Set<ClientState>>
const matchRooms = new Map();

function parseNonNegativeInt(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function sendJson(ws, payload) {
  if (ws.readyState !== WebSocket.OPEN) return false;
  try {
    ws.send(JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function removeClient(client) {
  const room = matchRooms.get(client.matchId);
  if (!room) return;

  room.delete(client);
  if (room.size === 0) {
    matchRooms.delete(client.matchId);
  }
}

function addClient(client) {
  if (!matchRooms.has(client.matchId)) {
    matchRooms.set(client.matchId, new Set());
  }
  matchRooms.get(client.matchId).add(client);
}

function deliverEventToClient(client, event) {
  if (client.ws.readyState !== WebSocket.OPEN) return;

  if (client.isReplaying) {
    client.pendingQueue.push(event);
    return;
  }

  if (event.type === 'ball' && Number.isInteger(event.seq)) {
    if (event.seq <= client.lastSentSeq) {
      return;
    }
    client.lastSentSeq = event.seq;
  }

  sendJson(client.ws, event);
}

export function deliverLocalMatchEvent(matchId, event) {
  const room = matchRooms.get(matchId);
  if (!room || room.size === 0) return;

  for (const client of room) {
    deliverEventToClient(client, event);
  }
}

export async function broadcastMatchEvent(matchId, event) {
  await publishMatchEvent(matchId, event);
}

async function handleClientConnect(ws, req) {
  let url;
  try {
    url = new URL(req.url || '/ws', 'http://localhost');
  } catch {
    ws.close(1008, 'Invalid connection URL');
    return;
  }

  const matchId = (url.searchParams.get('matchId') || 'demo').trim();
  const sinceParam =
    url.searchParams.get('since') ??
    url.searchParams.get('lastSeq') ??
    url.searchParams.get('fromSeq');
  const since = parseNonNegativeInt(sinceParam, 0);

  const client = {
    ws,
    matchId,
    isAlive: true,
    isReplaying: true,
    pendingQueue: [],
    lastSentSeq: since
  };

  addClient(client);

  ws.on('pong', () => {
    client.isAlive = true;
  });

  ws.on('message', (raw) => {
    client.isAlive = true;
    try {
      const msg = JSON.parse(raw.toString());
      if (msg && msg.type === 'ping') {
        sendJson(ws, { type: 'pong', ts: Date.now() });
      }
    } catch {
      // Ignore malformed client messages
    }
  });

  ws.on('close', () => {
    removeClient(client);
  });

  ws.on('error', () => {
    removeClient(client);
  });

  // Zero-gap replay: FIRST send all stored balls with seq > since in ascending order,
  // THEN flush buffered live events (deduped by seq), THEN stream live events.
  try {
    const match = await Match.findOne({ matchId }).lean();

    if (ws.readyState !== WebSocket.OPEN) {
      removeClient(client);
      return;
    }

    if (!match) {
      sendJson(ws, {
        type: 'error',
        code: 'MATCH_NOT_FOUND',
        message: `Match not found: ${matchId}`
      });
      ws.close(1008, 'Match not found');
      removeClient(client);
      return;
    }

    const [missedBalls, cycleBalls] = await Promise.all([
      Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean(),
      Ball.find({ matchId, cycle: match.cycle ?? 1 }).sort({ seq: 1 }).lean()
    ]);

    if (ws.readyState !== WebSocket.OPEN) {
      removeClient(client);
      return;
    }

    sendJson(ws, {
      type: 'connected',
      matchId,
      since,
      replayCount: missedBalls.length,
      ts: new Date().toISOString()
    });

    for (const ball of missedBalls) {
      const payload = { ...serializeBall(ball), replayed: true };
      if (payload.seq > client.lastSentSeq) {
        client.lastSentSeq = payload.seq;
      }
      sendJson(ws, payload);
    }

    sendJson(ws, {
      type: 'scoreboard',
      matchId,
      scoreboard: computeScoreboard(match, cycleBalls)
    });

    // Flush any live events buffered during async replay without gaps or duplicates
    client.isReplaying = false;
    const queued = client.pendingQueue;
    client.pendingQueue = [];
    for (const event of queued) {
      deliverEventToClient(client, event);
    }
  } catch (err) {
    console.error('[ws] Replay failed for match', matchId, err.message);
    client.isReplaying = false;
    client.pendingQueue = [];
    sendJson(ws, {
      type: 'error',
      code: 'REPLAY_ERROR',
      message: 'Failed to replay missed balls'
    });
  }
}

export function attachWebSocketServer(server) {
  wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024
  });

  wss.on('connection', (ws, req) => {
    handleClientConnect(ws, req);
  });

  heartbeatTimer = setInterval(() => {
    for (const room of matchRooms.values()) {
      for (const client of room) {
        if (!client.isAlive) {
          removeClient(client);
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
        }
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref();

  console.log('[ws] WebSocket hub attached on /ws');
  return wss;
}

export function getWsStats() {
  const rooms = {};
  let totalClients = 0;

  for (const [matchId, set] of matchRooms.entries()) {
    rooms[matchId] = set.size;
    totalClients += set.size;
  }

  return {
    totalClients,
    rooms,
    pubsub: getPubSubStatus()
  };
}

export async function closeWsHub() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  for (const room of matchRooms.values()) {
    for (const client of room) {
      try {
        client.ws.close(1001, 'Server shutting down');
      } catch {
        client.ws.terminate();
      }
    }
  }
  matchRooms.clear();

  if (wss) {
    await new Promise((resolve) => wss.close(() => resolve()));
    wss = null;
    console.log('[ws] WebSocket hub closed');
  }
}
