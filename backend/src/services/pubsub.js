import crypto from 'node:crypto';
import Redis from 'ioredis';
import { env } from '../config/env.js';

const CHANNEL_PREFIX = 'krikbuzz:match:';
const instanceId = crypto.randomUUID();

let pubClient = null;
let subClient = null;
let mode = 'memory';
let localHandler = null;
let isClosing = false;

function buildRedisClient(url, label) {
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    retryStrategy(times) {
      if (isClosing) return null;
      return Math.min(times * 500, 5_000);
    }
  });

  client.on('error', (err) => {
    console.warn(`[pubsub] Redis ${label} error: ${err.message}`);
  });

  client.on('reconnecting', () => {
    console.warn(`[pubsub] Redis ${label} reconnecting...`);
  });

  client.on('ready', () => {
    console.log(`[pubsub] Redis ${label} ready`);
  });

  return client;
}

export async function initPubSub(onMatchEvent) {
  localHandler = onMatchEvent;
  isClosing = false;

  if (!env.REDIS_URL) {
    mode = 'memory';
    console.log('[pubsub] REDIS_URL not set — using in-memory fan-out adapter');
    return { mode };
  }

  try {
    pubClient = buildRedisClient(env.REDIS_URL, 'pub');
    subClient = buildRedisClient(env.REDIS_URL, 'sub');

    await Promise.all([pubClient.connect(), subClient.connect()]);

    subClient.on('pmessage', (_pattern, channel, rawMessage) => {
      if (!localHandler) return;
      try {
        const envelope = JSON.parse(rawMessage);
        // Publisher already dispatched locally to avoid double delivery & extra hop
        if (envelope.origin === instanceId) return;

        const matchId = channel.startsWith(CHANNEL_PREFIX)
          ? channel.slice(CHANNEL_PREFIX.length)
          : envelope.matchId;

        if (matchId && envelope.event) {
          localHandler(matchId, envelope.event);
        }
      } catch (err) {
        console.warn('[pubsub] Failed to parse Redis message:', err.message);
      }
    });

    await subClient.psubscribe(`${CHANNEL_PREFIX}*`);
    mode = 'redis';
    console.log('[pubsub] Redis Pub/Sub adapter enabled for horizontal scaling');
    return { mode };
  } catch (err) {
    console.warn(
      `[pubsub] Redis unavailable (${err.message}) — falling back to in-memory fan-out`
    );
    await closePubSub();
    isClosing = false;
    mode = 'memory';
    return { mode };
  }
}

export async function publishMatchEvent(matchId, event) {
  // Always deliver locally immediately for minimal latency
  if (localHandler) {
    localHandler(matchId, event);
  }

  if (mode === 'redis' && pubClient && pubClient.status === 'ready') {
    const channel = `${CHANNEL_PREFIX}${matchId}`;
    const payload = JSON.stringify({
      origin: instanceId,
      matchId,
      event
    });

    try {
      await pubClient.publish(channel, payload);
    } catch (err) {
      console.warn('[pubsub] Redis publish failed (local delivery still succeeded):', err.message);
    }
  }
}

export function getPubSubStatus() {
  return {
    mode,
    instanceId,
    redisConfigured: Boolean(env.REDIS_URL),
    pubStatus: pubClient?.status ?? null,
    subStatus: subClient?.status ?? null
  };
}

export async function closePubSub() {
  isClosing = true;
  const clients = [subClient, pubClient].filter(Boolean);
  subClient = null;
  pubClient = null;

  await Promise.allSettled(
    clients.map(async (client) => {
      try {
        if (client.status === 'ready' || client.status === 'connect') {
          await client.quit();
        } else {
          client.disconnect();
        }
      } catch {
        client.disconnect();
      }
    })
  );

  mode = 'memory';
}
