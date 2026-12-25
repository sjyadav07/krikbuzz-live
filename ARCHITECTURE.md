# Krikbuzz Live — Architecture & Engineering Design

## 1. System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (Vercel / PWA)"]
        UI["React + Vite + Tailwind"]
        WSClient["Native WS Client\n(Backoff + ?since replay)"]
        SW["Service Worker\n(Offline Scorecard Cache)"]
        Voice["Web Speech API\n(Voice Ask)"]
    end

    subgraph Backend["Backend Cluster (Render / Node.js)"]
        API["Express REST API\n(Helmet, CORS, Zod, JWT, RBAC)"]
        WSHub["WebSocket Hub (/ws)\nRoom Map + Replay Buffer"]
        Sim["Match Simulator\n(Per-match Lock + Atomic seq)"]
        Engine["Scoreboard Engine\n(Pure Functions)"]
        Pred["Predictions & Leaderboard"]
        Chat["Chat + Rate Limiter\n+ Moderation Pipeline"]
        AI["AI Service\n(Async Commentary, Ask, Summary)"]
    end

    subgraph Data["Persistence & Scaling"]
        Mongo[("MongoDB Atlas\n(Mongoose)")]
        Redis[("Redis Pub/Sub\n(Optional G1)")]
        Groq["Groq LLM API\n(llama-3.1-8b-instant)"]
    end

    UI -->|HTTPS / Bearer JWT| API
    WSClient <-->|WSS /ws?matchId&since| WSHub
    Voice --> UI
    SW -.->|Cache fallback| UI

    API --> Pred
    API --> Chat
    API --> AI
    API --> Sim

    Sim -->|Atomic $inc lastSeq| Mongo
    Sim --> Engine
    Sim -->|Immediate emit| WSHub
    Sim -.->|Non-blocking hooks| Pred
    Sim -.->|Non-blocking hooks| AI

    Pred --> Mongo
    Chat --> Mongo
    AI --> Mongo
    AI <-->|Timeout + Retry| Groq
    Chat -.->|Optional AI check| Groq

    WSHub <-->|When REDIS_URL set| Redis
    WSHub -.->|Fallback when unset| WSHub
```

---

## 2. Data Model (MongoDB Collections & Indexes)

| Collection | Key Fields | Indexes & Purpose |
|------------|-----------|-------------------|
| `users` | `name`, `email`, `passwordHash` (`select: false`), `role` (`"fan"` \| `"admin"`) | `{ email: 1 }` **unique** — prevents duplicate accounts and accelerates login |
| `matches` | `matchId` (`"demo"`), `title`, `status`, `oversPerInnings`, `teams`, `currentInnings`, `battingTeamIndex`, `lastSeq`, `cycle`, `isSimulatorRunning`, `inningsSummaries[]` | `{ matchId: 1 }` **unique** — atomic `$inc: { lastSeq: 1 }` counter guarantees gap-free monotonic sequencing |
| `balls` | `matchId`, `seq`, `cycle`, `innings`, `over`, `ballInOver`, `overDisplay`, `isLegal`, `striker`, `nonStriker`, `bowler`, `runsBat`, `runsExtras`, `totalRuns`, `extraType`, `isWicket`, `wicketType`, `dismissedPlayer`, `commentary`, `commentaryStatus`, `timestamp` | `{ matchId: 1, seq: 1 }` **unique** (strict replay order & duplicate guard), `{ matchId: 1, innings: 1, over: 1 }` (prediction lock checks), `{ matchId: 1, cycle: 1, seq: 1 }` (fast scoreboard rebuild) |
| `predictions` | `matchId`, `userId`, `userName`, `innings`, `over`, `bucket` (`"0-5"` \| `"6-10"` \| `"11+"`), `status` (`"pending"` \| `"scored"`), `actualRuns`, `actualBucket`, `points` | `{ matchId: 1, userId: 1, innings: 1, over: 1 }` **unique** (1 prediction per fan per over), `{ matchId: 1, status: 1, points: -1 }` (leaderboard aggregation) |
| `chatmessages` | `matchId`, `userId`, `userName`, `userRole`, `text`, `moderated`, `createdAt` | `{ matchId: 1, createdAt: -1 }` (fast recent chat hydration) |

### Why `cycle` + Monotonic `seq`?
On automatic match-loop resets (after innings 2 finishes), `cycle` increments (`1 -> 2 -> 3`) while `seq` **keeps increasing strictly forever**.
- Existing `{ matchId, seq }` uniqueness is never violated.
- Connected or reconnecting clients using `?since=<lastSeq>` never miss a ball or collide with old sequence numbers.
- `computeScoreboard` filters by `match.cycle`, giving a clean fresh scorecard every match cycle.

---

## 3. Zero-Gap WebSocket Replay & Optional Redis Pub/Sub

### Zero-Gap Replay Protocol (`wsHub.js`)
When a client connects to `/ws?matchId=demo&since=42`:
1. Socket is registered in `matchRooms.get(matchId)` with `isReplaying = true` and `pendingQueue = []`.
2. Any live events broadcast **during** the async MongoDB query are appended to `pendingQueue` instead of racing past replayed balls.
3. Server fetches `Ball.find({ matchId, seq: { $gt: 42 } }).sort({ seq: 1 })` and sends each missed ball (`replayed: true`) while advancing `lastSentSeq`.
4. Server sends the latest computed `scoreboard` snapshot.
5. Server sets `isReplaying = false` and flushes `pendingQueue`, **dropping any ball with `seq <= lastSentSeq`** to eliminate duplicates.
6. A 30-second server `ping`/`pong` heartbeat terminates dead sockets and deletes empty room sets to prevent memory leaks.

On the client (`useMatchSocket.js`):
- Tracks highest seen `seq` in a `useRef`.
- On disconnect/network blip, reconnects with exponential backoff (`1s -> 2s -> 4s -> … -> 15s` + jitter) passing `?since=<lastSeq>`.
- Deduplicates incoming deliveries by `seq` inside a `Set`.

### Horizontal Scaling via Redis Pub/Sub (`pubsub.js`)
- **Single instance (`REDIS_URL` empty):** Calls `deliverLocalMatchEvent` directly in memory (`mode: "memory"`).
- **Multi-instance (`REDIS_URL` set):** Connects separate `ioredis` publisher & subscriber clients subscribed to `krikbuzz:match:*`.
  - Publisher delivers locally immediately (zero extra hop) and publishes `{ origin: instanceId, matchId, event }` to Redis.
  - Other backend instances receive via `pmessage`, ignore messages matching their own `instanceId` (preventing double delivery), and fan out to their local WebSocket clients.
  - If Redis goes down, publishing gracefully degrades to local delivery without crashing the server.

---

## 4. AI Grounding & Hallucination-Prevention Strategy

1. **Non-Blocking Live Feed:** The simulator persists and broadcasts the raw `ball` event + `scoreboard` **before** calling Groq. AI latency or downtime can never stall ball updates.
2. **Pre-Computed Verified Context:** For **Ask the Match**, pure Node.js (`computeScoreboard` + `buildMatchContext`) computes every aggregate number (runs, wickets, overs, CRR, RRR, top scorer, best bowler, extras, fall of wickets, runs per over, last 6 balls) directly from MongoDB. The LLM never calculates totals itself.
3. **Strict Grounding Prompt:** Groq (`temperature: 0.1`) is instructed to cite ONLY numbers present in `MATCH_DATA` JSON and refuse out-of-scope questions (weather, career stats, predictions, unrelated topics).
4. **Deterministic Fallbacks Everywhere:**
   - Missing `GROQ_API_KEY`, HTTP `429`, timeout (`AbortController`), or malformed JSON all return structured `{ ok: false }` — never crashing the request.
   - Commentary falls back to punchy event-template lines.
   - Ask the Match falls back to exact rule-matched context answers + explicit out-of-scope refusal.
   - Moderation falls back to fast deterministic rule-based profanity/link/spam filtering.
   - Innings Summary normalizes output to **exact 3 highlights** with a stats-based fallback.

---

## 5. Scaling Bottlenecks at 100,000 Concurrent Fans

If Krikbuzz Live scaled to **100k concurrent spectators** on a single match:
1. **Single-Process WebSocket Fan-Out & Memory:** Each open WS socket holds TLS/TCP buffers (~10–30 KB). **Mitigation:** Shard connections across 10–20 stateless WS gateway pods behind an L7 load balancer using Redis Pub/Sub (or Redis Streams / Kafka / NATS JetStream) so publishers broadcast once per event rather than 100k times.
2. **MongoDB Reconnect Stampede:** If a gateway restarts and 20k clients immediately reconnect with `?since=<seq>`, querying MongoDB 20k times in parallel causes a thundering herd. **Mitigation:** Serve replay buffers (`last 200 balls`) from an in-memory/Redis ring buffer (`ZRANGEBYSCORE`), hitting MongoDB only for very old `since` values; add client jitter on reconnect backoff (already implemented!).
3. **Per-Instance Chat Rate Limiter:** Current `chatService.js` stores per-user timestamps in an in-process `Map`, which wouldn't synchronize across multiple backend instances. **Mitigation:** Move the sliding window counter to Redis (`INCR` + `PEXPIRE` or Lua script).
4. **LLM Cost & Rate Limits:** Calling Groq per ball works fine per *match*, and caching `commentary` + `inningsSummaries` in MongoDB avoids per-fan LLM calls. For `Ask the Match` at scale, add per-user rate limits + semantic/question-key caching invalidated when `lastSeq` changes.
5. **Leaderboard Read Load:** Currently computed by scanning a match's predictions collection. **Mitigation:** Maintain an incremental Redis Sorted Set (`ZINCRBY leaderboard:<matchId> <points> <userId>`) and cache the top 50 snapshot per over.

---

## 6. Key Engineering Trade-Offs

| Decision | Chosen Approach | Trade-Off & Rationale |
|----------|----------------|----------------------|
| Transport | Native `ws` over Socket.IO | Lighter wire overhead, zero protocol lock-in, matches exact contract `ws://<host>/ws?matchId=<id>&since=<seq>` |
| Score Truth | Recomputed from stored `Ball` docs | Slightly more CPU per ball (negligible for T20/demo matches), guarantees 100% consistency with zero drift on wides/no-balls/wickets |
| Seq Concurrency | Single-writer promise lock + `$inc: { lastSeq: 1 }` | Eliminates race conditions between timer ticks & admin triggers cleanly without multi-document Mongo transactions |
| Loop Reset | Increment `cycle`, keep `seq` monotonic | Preserves unique `{ matchId, seq }` index and zero-gap replay invariant forever |
| Moderation Order | Rule filter → Groq AI JSON check | Sub-millisecond blocking of obvious abuse/links; saves Groq tokens; fails safe if AI is unavailable |
| Offline UX | Service Worker + `localStorage` snapshot | Keeps app usable on flaky mobile connections even before WebSocket reconnects |
