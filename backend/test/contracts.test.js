import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.NODE_ENV ??= 'test';
process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/krikbuzz_test';
process.env.JWT_SECRET ??= 'test-secret-key-at-least-32-chars-long';
process.env.REDIS_URL = '';
process.env.GROQ_API_KEY = '';

const { createApp } = await import('../src/app.js');
const { signToken } = await import('../src/utils/jwt.js');
const { initPubSub, publishMatchEvent, closePubSub } = await import('../src/services/pubsub.js');
const {
  attachWebSocketServer,
  deliverLocalMatchEvent,
  closeWsHub
} = await import('../src/services/wsHub.js');

describe('HTTP Contract, RBAC & Validation', () => {
  let server;
  let baseUrl;
  let fanToken;
  let adminToken;
  let receivedPubSub = null;

  before(async () => {
    await initPubSub((matchId, event) => {
      receivedPubSub = { matchId, event };
      deliverLocalMatchEvent(matchId, event);
    });

    const app = createApp();
    server = http.createServer(app);
    attachWebSocketServer(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    fanToken = signToken({
      _id: '507f1f77bcf86cd799439011',
      email: 'fan@krikbuzz.local',
      name: 'Demo Fan',
      role: 'fan'
    });
    adminToken = signToken({
      _id: '507f1f77bcf86cd799439012',
      email: 'admin@krikbuzz.local',
      name: 'Match Admin',
      role: 'admin'
    });
  });

  after(async () => {
    await closeWsHub();
    await closePubSub();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/health returns 200 { status: "ok" }', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  it('POST /api/auth/signup rejects malformed payloads with 400', async () => {
    const res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '12', name: 'A' })
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(data.details) && data.details.length >= 3);
  });

  it('GET /api/auth/me enforces JWT authentication', async () => {
    const unauth = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauth.status, 401);

    const bad = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer invalid.jwt.token' }
    });
    assert.equal(bad.status, 401);
  });

  it('POST /api/matches/demo/simulate enforces admin RBAC (401/403)', async () => {
    const unauth = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ball' })
    });
    assert.equal(unauth.status, 401);

    const fan = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fanToken}`
      },
      body: JSON.stringify({ action: 'ball' })
    });
    assert.equal(fan.status, 403);

    const badAction = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ action: 'explode' })
    });
    assert.equal(badAction.status, 400);
  });

  it('validates balls query, predictions, chat, delete RBAC, and ask payloads', async () => {
    const badSince = await fetch(`${baseUrl}/api/matches/demo/balls?since=-1`);
    assert.equal(badSince.status, 400);

    const predUnauth = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ innings: 1, over: 1, bucket: '6-10' })
    });
    assert.equal(predUnauth.status, 401);

    const predBadBucket = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fanToken}`
      },
      body: JSON.stringify({ innings: 1, over: 1, bucket: '20+' })
    });
    assert.equal(predBadBucket.status, 400);

    const chatUnauth = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello' })
    });
    assert.equal(chatUnauth.status, 401);

    const delUnauth = await fetch(`${baseUrl}/api/matches/demo/chat/507f1f77bcf86cd799439011`, {
      method: 'DELETE'
    });
    assert.equal(delUnauth.status, 401);

    const delBadId = await fetch(`${baseUrl}/api/matches/demo/chat/bad-id`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${fanToken}` }
    });
    assert.equal(delBadId.status, 400);

    const delAdminBadId = await fetch(`${baseUrl}/api/matches/demo/chat/bad-id`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(delAdminBadId.status, 400);

    const askUnauth = await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Score?' })
    });
    assert.equal(askUnauth.status, 401);

    const askShort = await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${fanToken}`
      },
      body: JSON.stringify({ question: 'a' })
    });
    assert.equal(askShort.status, 400);

    const badHistoryCycle = await fetch(`${baseUrl}/api/matches/demo/history/abc`);
    assert.equal(badHistoryCycle.status, 400);

    const zeroHistoryCycle = await fetch(`${baseUrl}/api/matches/demo/history/0`);
    assert.equal(zeroHistoryCycle.status, 400);

    const badHistoryLimit = await fetch(`${baseUrl}/api/matches/demo/history?limit=999`);
    assert.equal(badHistoryLimit.status, 400);
  });

  it('pub/sub falls back gracefully to in-memory fan-out when REDIS_URL is empty', async () => {
    await publishMatchEvent('demo', { type: 'ball', seq: 99 });
    assert.deepEqual(receivedPubSub, {
      matchId: 'demo',
      event: { type: 'ball', seq: 99 }
    });
  });
});
