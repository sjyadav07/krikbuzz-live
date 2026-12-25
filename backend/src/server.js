import http from 'node:http';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { ensureDemoMatch } from './scripts/seed.js';
import { initPubSub, closePubSub } from './services/pubsub.js';
import {
  attachWebSocketServer,
  deliverLocalMatchEvent,
  closeWsHub
} from './services/wsHub.js';
import {
  registerSimulatorHooks,
  startAllActiveSimulators,
  stopAllSimulators
} from './services/matchSimulator.js';
import { scoreOverPredictions } from './services/predictionService.js';
import { registerAiModerator } from './services/moderationService.js';
import {
  handleBallCommentaryHook,
  moderateWithGroq,
  generateInningsSummary
} from './services/aiService.js';
import { isGroqConfigured, getGroqModel } from './services/groqService.js';

let server;
let isShuttingDown = false;

async function start() {
  await connectDB(env.MONGO_URI);
  await ensureDemoMatch();

  const pubsubStatus = await initPubSub(deliverLocalMatchEvent);

  const app = createApp();
  server = http.createServer(app);
  attachWebSocketServer(server);

  registerAiModerator(moderateWithGroq);
  registerSimulatorHooks({
    onBall: handleBallCommentaryHook,
    onOverComplete: scoreOverPredictions,
    onInningsComplete: generateInningsSummary
  });

  await startAllActiveSimulators();

  server.listen(env.PORT, () => {
    const aiMode = isGroqConfigured() ? `groq:${getGroqModel()}` : 'fallback';
    console.log(
      `[server] Krikbuzz Live API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, pubsub: ${pubsubStatus.mode}, ai: ${aiMode})`
    );
  });
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[server] Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[server] Forced shutdown after timeout');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    stopAllSimulators();
    await closeWsHub();
    await closePubSub();

    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      console.log('[server] HTTP server closed');
    }

    await disconnectDB();
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (err) {
    console.error('[server] Error during shutdown:', err.message);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
