import mongoose from 'mongoose';
import { ChatMessage, Match } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { moderateChatMessage } from './moderationService.js';
import { broadcastMatchEvent } from './wsHub.js';

// Contract M5: 5 messages per 10 seconds per user (HTTP 429 on exceed)
const CHAT_RATE_LIMIT_MAX = 5;
const CHAT_RATE_LIMIT_WINDOW_MS = 10_000;

// Map<userId, number[]> of message timestamps (ms)
const userMessageTimestamps = new Map();

export function checkChatRateLimit(userId, now = Date.now()) {
  const key = String(userId);
  const cutoff = now - CHAT_RATE_LIMIT_WINDOW_MS;
  const timestamps = (userMessageTimestamps.get(key) || []).filter((ts) => ts > cutoff);

  if (timestamps.length >= CHAT_RATE_LIMIT_MAX) {
    const oldestInWindow = timestamps[0];
    const retryAfterMs = Math.max(100, CHAT_RATE_LIMIT_WINDOW_MS - (now - oldestInWindow));
    userMessageTimestamps.set(key, timestamps);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000)
    };
  }

  timestamps.push(now);
  userMessageTimestamps.set(key, timestamps);

  // Opportunistic lightweight cleanup to prevent unbounded map growth
  if (userMessageTimestamps.size > 5_000) {
    for (const [uid, list] of userMessageTimestamps.entries()) {
      const active = list.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        userMessageTimestamps.delete(uid);
      } else {
        userMessageTimestamps.set(uid, active);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetChatRateLimits() {
  userMessageTimestamps.clear();
}

export function serializeChatMessage(doc) {
  const msg = doc?.toObject ? doc.toObject() : doc;
  return {
    id: String(msg._id ?? msg.id),
    matchId: msg.matchId,
    userId: String(msg.userId),
    userName: msg.userName,
    userRole: msg.userRole || 'fan',
    text: msg.text,
    createdAt: msg.createdAt ? new Date(msg.createdAt).toISOString() : new Date().toISOString()
  };
}

export async function getRecentChatMessages(matchId, limit = 50) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const messages = await ChatMessage.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  // Return oldest -> newest so chat UI renders naturally top-to-bottom
  return messages.reverse().map(serializeChatMessage);
}

export async function postChatMessage({ matchId, user, text }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  // 1) Enforce per-user rate limit (5 msgs / 10s -> HTTP 429)
  const rateCheck = checkChatRateLimit(user.id);
  if (!rateCheck.allowed) {
    const err = new AppError(
      `Rate limit exceeded: max ${CHAT_RATE_LIMIT_MAX} messages per 10 seconds`,
      429,
      'CHAT_RATE_LIMITED',
      { retryAfterSeconds: rateCheck.retryAfterSeconds }
    );
    err.retryAfterSeconds = rateCheck.retryAfterSeconds;
    throw err;
  }

  // 2) Run moderation BEFORE saving or broadcasting (blocked -> HTTP 422)
  const moderation = await moderateChatMessage(text);
  if (!moderation.allowed) {
    throw new AppError(
      moderation.reason || 'Message blocked by moderation',
      422,
      'MESSAGE_MODERATED',
      { source: moderation.source }
    );
  }

  // 3) Persist and broadcast in real time
  const created = await ChatMessage.create({
    matchId,
    userId: user.id,
    userName: user.name,
    userRole: user.role || 'fan',
    text: text.trim(),
    moderated: true,
    createdAt: new Date()
  });

  const message = serializeChatMessage(created);

  await broadcastMatchEvent(matchId, {
    type: 'chat',
    matchId,
    message
  });

  return message;
}

export function canDeleteChatMessage(message, user) {
  if (!message || !user) return false;
  if (user.role === 'admin') return true;
  return String(message.userId) === String(user.id);
}

export async function deleteChatMessage({ matchId, messageId, user }) {
  if (!mongoose.Types.ObjectId.isValid(messageId)) {
    throw new AppError('Invalid chat message ID', 400, 'INVALID_ID');
  }

  const existing = await ChatMessage.findOne({
    _id: messageId,
    matchId
  });

  if (!existing) {
    throw new AppError('Chat message not found', 404, 'MESSAGE_NOT_FOUND');
  }

  if (!canDeleteChatMessage(existing, user)) {
    throw new AppError(
      'Forbidden: you can only delete your own messages',
      403,
      'FORBIDDEN'
    );
  }

  await existing.deleteOne();

  await broadcastMatchEvent(matchId, {
    type: 'chat_deleted',
    matchId,
    messageId: String(existing._id)
  });

  return { deleted: true, messageId: String(existing._id) };
}
