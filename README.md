# Krikbuzz Live

A real-time, mobile-first cricket match centre with live WebSocket ball streaming, zero-gap reconnect replay, over-by-over fan predictions & leaderboard, moderated fan chat, and strictly grounded Groq AI features (ball commentary, **Ask the Match**, chat moderation, and 3-highlight innings summaries).

Ready to deploy on **Vercel** (frontend), **Render** (backend), and **MongoDB Atlas** (database), with optional **Redis Pub/Sub** for horizontal WebSocket scaling.

---

## Feature Checklist

### Mandatory (M1–M7)

- [x] **M1 Auth & RBAC** — `bcryptjs` password hashing, HS256 JWT auth middleware, strict `fan` vs `admin` role enforcement. Client-supplied roles on signup are ignored/stripped and always forced to `"fan"`.
- [x] **M2 Live Feed & Ball Simulator** — Persistent MongoDB collections (`User`, `Match`, `Ball`, `Prediction`, `ChatMessage`) with unique compound index `{ matchId: 1, seq: 1 }`. Auto-looping simulator for match `"demo"` (~2.5s–2.8s/ball) with legal balls vs wides/no-balls, strike & bowler rotation, wickets, innings break, and seamless cycle loop reset while keeping `seq` strictly increasing.
- [x] **M3 Realtime & Replay** — Native `ws` hub (`/ws?matchId=demo&since=<seq>`) with zero-gap replay (buffers live events arriving during DB replay and deduplicates by `seq`), ping/pong heartbeats, auto-reconnect with exponential backoff, and subtle status indicator (`Live`, `Catching up…`, `Reconnecting…`, `Offline`).
- [x] **M4 Predictions & Leaderboard** — Over buckets (`"0-5"`, `"6-10"`, `"11+"`), one prediction per fan per `(matchId, innings, over)` via unique index + server check, auto-locked once the over starts, auto-scored on over completion (**10** exact / **3** adjacent / **0** miss), live leaderboard broadcast over WebSocket.
- [x] **M5 Fan Chat** — Real-time match chat with per-user server-side rate limit (**5 messages / 10 seconds** → HTTP `429` with `Retry-After`), pre-save moderation (blocked → HTTP `422`), and admin delete (`DELETE /api/matches/:id/chat/:messageId`).
- [x] **M6 AI Features (Non-Blocking & Grounded)** —
  - **(a) Ball-by-Ball Commentary:** Emits raw ball event immediately first, then asynchronously generates 1-line Groq AI commentary, saves to DB, and broadcasts `commentary_update` by `seq` (with deterministic template fallback).
  - **(b) "Ask the Match":** Pre-computes exact stats from MongoDB in pure Node.js before sending ONLY verified JSON to Groq with strict anti-hallucination prompting and out-of-scope refusal (plus deterministic grounded fallback).
- [x] **M7 UI/UX & Accessibility** — Dark cricket-broadcast UI (360px+ mobile-first), bottom mobile nav / desktop tabs, loading skeletons, empty states, error banners/toasts, keyboard focus rings, and `aria-live="polite"` on live scores.

### Good to Have (G1–G2)

- [x] **G1 Redis Pub/Sub Scaling** — Uses `ioredis` when `REDIS_URL` is configured for cross-instance WebSocket fan-out, with automatic graceful fallback to in-memory fan-out when unset or unavailable.
- [x] **G2 AI Innings Summary** — Generates and broadcasts **exactly 3 grounded highlights** at the end of each innings (`GET /api/matches/:id/summary` + `innings_summary` WS event).

### Bonus Features

- [x] **PWA Offline Scorecard** — `manifest.json` + service worker (`public/sw.js`) + `localStorage` cache for last known scoreboard while offline.
- [x] **Browser Wicket Notifications** — Notification API toggle with permission prompt alerting fans on `wicket_alert` events.
- [x] **Voice "Ask the Match"** — Microphone button using the browser Web Speech API (`SpeechRecognition`).

---

## Monorepo Structure

```text
krikbuzz-live/
├── backend/
│   ├── src/
│   │   ├── config/          # env.js (Zod validated), db.js (Mongoose)
│   │   ├── middleware/      # auth.js (JWT + RBAC), validate.js, errorHandler.js
│   │   ├── models/          # User, Match, Ball, Prediction, ChatMessage
│   │   ├── routes/          # health.js, auth.js, matches.js
│   │   ├── scripts/         # seed.js (demo match + env-based admin/fan)
│   │   ├── services/        # scoreboardEngine, matchSimulator, wsHub, pubsub,
│   │   │                    # predictionService, chatService, moderationService,
│   │   │                    # groqService, aiService
│   │   ├── utils/           # AppError.js, jwt.js
│   │   ├── app.js           # Express app (helmet, cors, rate-limit, routes)
│   │   └── server.js        # HTTP + WS server, simulator hooks, graceful shutdown
│   ├── test/
│   │   ├── core.test.js     # Pure unit tests (scoreboard, scoring, mod, AI context)
│   │   └── contracts.test.js# HTTP contract, RBAC, validation & pub/sub tests
│   └── .env.example
├── frontend/
│   ├── public/              # manifest.json, sw.js, icon.svg
│   ├── src/
│   │   ├── components/      # Header, ScoreHero, CommentaryFeed, PredictionsPanel,
│   │   │                    # ChatPanel, AskMatchPanel, AdminPanel, AuthModal, ToastBanner
│   │   ├── hooks/           # useMatchSocket.js (exponential backoff + ?since replay)
│   │   ├── lib/             # config.js, api.js (offline scoreboard cache)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js       # Dev proxy for /api and /ws -> localhost:4000
│   └── .env.example
├── .env.example
├── .gitignore
├── ARCHITECTURE.md
└── README.md
```

---

## Local Setup

### Prerequisites

- Node.js `>= 20`
- MongoDB Atlas URI (or local MongoDB instance)
- Optional: Groq API key (runs smoothly in deterministic fallback mode without it)
- Optional: Redis URL (runs smoothly in single-instance memory mode without it)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env
# Edit backend/.env with your MONGO_URI, JWT_SECRET, and seed credentials
npm run seed
npm run dev             # Starts http://localhost:4000 + ws://localhost:4000/ws
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env    # Optional for local dev (Vite proxies /api & /ws automatically)
npm run dev             # Starts http://localhost:5173
```

### 3. Run Automated Tests & Build

```bash
# Backend unit + contract tests
cd backend && npm test

# Frontend production build
cd frontend && npm run build
```

---

## Demo Test Logins

Configure these values inside your local `backend/.env` before running `npm run seed` (never commit real `.env` files or secrets):

| Role  | Email                  | Password       | Access                                                           |
| ----- | ---------------------- | -------------- | ---------------------------------------------------------------- |
| Fan   | `fan@krikbuzz.local`   | `Fan@123456`   | Predictions, leaderboard, fan chat, Ask the Match                |
| Admin | `admin@krikbuzz.local` | `Admin@123456` | Everything above + simulator controls (`simulate`) & chat delete |

You can also create new fan accounts anytime via the **Sign Up** UI (`POST /api/auth/signup`), which always assigns `"fan"`.

---

## Environment Variables (`.env.example`)

### Backend (`backend/.env`)

| Variable                                                 | Required | Default                 | Description                                                       |
| -------------------------------------------------------- | -------- | ----------------------- | ----------------------------------------------------------------- |
| `PORT`                                                   | No       | `4000`                  | HTTP & WebSocket server port                                      |
| `NODE_ENV`                                               | No       | `development`           | `development`, `test`, or `production`                            |
| `MONGO_URI`                                              | **Yes**  | —                       | MongoDB Atlas connection string                                   |
| `JWT_SECRET`                                             | **Yes**  | —                       | Signing secret (min 16 chars dev, **min 32 chars in production**) |
| `JWT_EXPIRES_IN`                                         | No       | `7d`                    | JWT expiry duration                                               |
| `ALLOWED_ORIGINS`                                        | No       | `http://localhost:5173` | Comma-separated CORS allowlist (set to Vercel URL in prod)        |
| `RATE_LIMIT_WINDOW_MS`                                   | No       | `60000`                 | Global API limiter window (ms)                                    |
| `RATE_LIMIT_MAX`                                         | No       | `300`                   | Max requests per IP per window (skips `/api/health`)              |
| `REDIS_URL`                                              | No       | `""`                    | Optional Redis connection URL for horizontal WS Pub/Sub           |
| `GROQ_API_KEY`                                           | No       | `""`                    | Groq API key; if empty, deterministic fallback mode is used       |
| `GROQ_MODEL`                                             | No       | `llama-3.1-8b-instant`  | Groq model identifier                                             |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD`          | Seed     | —                       | Seeded admin account for `npm run seed`                           |
| `SEED_FAN_NAME` / `SEED_FAN_EMAIL` / `SEED_FAN_PASSWORD` | Seed     | —                       | Optional seeded fan account for `npm run seed`                    |

### Frontend (`frontend/.env`)

| Variable                | Required | Default               | Description                                                   |
| ----------------------- | -------- | --------------------- | ------------------------------------------------------------- |
| `VITE_API_BASE_URL`     | Prod     | `""` (Vite proxy)     | Render backend URL (e.g. `https://krikbuzz-api.onrender.com`) |
| `VITE_WS_URL`           | Prod     | derived from API base | WebSocket URL (e.g. `wss://krikbuzz-api.onrender.com/ws`)     |
| `VITE_DEFAULT_MATCH_ID` | No       | `demo`                | Default match ID loaded on startup                            |

---

## API & WebSocket Reference

### REST Endpoints

| Method   | Endpoint                             | Auth      | Purpose                                                                   |
| -------- | ------------------------------------ | --------- | ------------------------------------------------------------------------- |
| `GET`    | `/api/health`                        | Public    | Returns `{ "status": "ok" }` (`200`)                                      |
| `POST`   | `/api/auth/signup`                   | Public    | Register fan account (strips client `role`, forces `"fan"`)               |
| `POST`   | `/api/auth/login`                    | Public    | Authenticate and return `{ token, user }`                                 |
| `GET`    | `/api/auth/me`                       | Bearer    | Verify token and return current user                                      |
| `GET`    | `/api/matches`                       | Public    | List matches (includes `"demo"`)                                          |
| `GET`    | `/api/matches/:id`                   | Public    | Match details + WebSocket/PubSub stats                                    |
| `GET`    | `/api/matches/:id/scoreboard`        | Public    | Exact scoreboard computed from stored balls                               |
| `GET`    | `/api/matches/:id/balls?since=<seq>` | Public    | All balls with `seq > since`, ascending                                   |
| `GET`    | `/api/matches/:id/summary`           | Public    | Grounded innings summaries (3 highlights each)                            |
| `POST`   | `/api/matches/:id/predictions`       | Bearer    | Submit `{ innings, over, bucket }` (`"0-5"`, `"6-10"`, `"11+"`)           |
| `GET`    | `/api/matches/:id/predictions/me`    | Bearer    | Current fan's predictions & points summary                                |
| `GET`    | `/api/matches/:id/leaderboard`       | Public    | Ranked leaderboard with exact/close counts & recent results               |
| `GET`    | `/api/matches/:id/chat`              | Public    | Recent moderated chat messages                                            |
| `POST`   | `/api/matches/:id/chat`              | Bearer    | Post `{ text }` (5 msgs / 10s → `429`; abusive/spam → `422`)              |
| `DELETE` | `/api/matches/:id/chat/:messageId`   | **Admin** | Delete flagged message and broadcast `chat_deleted`                       |
| `POST`   | `/api/matches/:id/ask`               | Bearer    | Grounded `{ question }` → `{ answer, source, meta }`                      |
| `POST`   | `/api/matches/:id/simulate`          | **Admin** | `{ action: "ball"\|"start"\|"pause"\|"resume"\|"reset"\|"fast_forward" }` |

### WebSocket Protocol (`ws://<host>/ws?matchId=demo&since=<seq>`)

On connect, the server replays every stored ball with `seq > since` in ascending order, sends the current `scoreboard` snapshot, then flushes buffered live events deduplicated by `seq`.

Event types: `connected`, `ball`, `commentary_update`, `scoreboard`, `wicket_alert`, `chat`, `chat_deleted`, `prediction_result`, `innings_summary`, `pong`.

---

## Deployment Guide (MongoDB Atlas + Render + Vercel)

1. **MongoDB Atlas**
   - Create a free M0 cluster, add a DB user, allow network access (`0.0.0.0/0` for Render free tier), and copy the SRV URI.
2. **Backend (Render)**
   - Create a **Web Service** pointing to `backend/` (Root Directory: `backend`).
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Add env vars: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ random chars), `ALLOWED_ORIGINS=https://<your-app>.vercel.app`, `GROQ_API_KEY`, optional `REDIS_URL`, and seed env vars.
   - Run `npm run seed` once via Render Shell (the server also auto-creates `"demo"` match on boot).
   - Verify `https://<your-api>.onrender.com/api/health` returns `{"status":"ok"}`.
3. **Frontend (Vercel)**
   - Import repo with Root Directory: `frontend` (Framework: **Vite**).
   - Add env vars: `VITE_API_BASE_URL=https://<your-api>.onrender.com` and `VITE_WS_URL=wss://<your-api>.onrender.com/ws`.
   - Deploy and update backend `ALLOWED_ORIGINS` to match the final Vercel domain.

---

## AI Usage Log

| Area                   | Model / Tool                          | How It Was Used                                        | Safety / Grounding                                                                                                             |
| ---------------------- | ------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Live Ball Commentary   | Groq (`llama-3.1-8b-instant`)         | Async 1-line broadcast commentary per ball             | Structured single-ball JSON only; non-blocking; template fallback on missing key/timeout                                       |
| Ask the Match          | Groq (`llama-3.1-8b-instant`)         | Answers fan questions from live match context          | Pure Node.js pre-computed MongoDB JSON; strict anti-hallucination system prompt; out-of-scope refusal + deterministic fallback |
| Chat Moderation        | Groq (`llama-3.1-8b-instant`) + rules | Pre-save toxicity/hate/spam classification             | Fast local rule filter runs first; JSON-mode AI check runs second; fails safe to rules if unavailable                          |
| Innings Summary        | Groq (`llama-3.1-8b-instant`)         | Generates exactly 3 highlights per innings             | Stats-only JSON input; normalized to 3 strings; grounded fallback generator                                                    |
| Development Assistance | Antigravity AI coding assistant       | Boilerplate scaffolding, module review, test authoring | All code manually reviewed, built, tested (`npm test`, `npm run build`), and committed step-by-step                            |

## Key Features

- **Redesigned Matchday UI:** Clean, responsive live match experience organized into focused tabs — `MATCHDAY`, `SCORECARD`, `OVERS`, `HISTORY`, `PREDICT`, `ASK AI`, and `CROWD`.
- **Match History (`HISTORY` tab):** Browse past simulated match cycles, final scores, and match results in one place.
- **Alternating Batting Order:** Teams automatically alternate who bats first across consecutive match cycles for varied gameplay.
- **Victory Screen & Post-Match Summary:** Displays the winning team and match summary for **15–20 seconds** at the end of each match before the simulator resets to the next cycle.
- **Predictions & Live Leaderboard:** Lock in one prediction per over (`0-5`, `6-10`, `11+`) before it starts and climb the leaderboard (`10 / 3 / 0` points).
- **Ask the Match (AI Q&A):** Grounded AI assistant with both text and voice input to answer live match questions.
- **Live Crowd Chat & Moderation:** Real-time WebSocket fan chat with rate limiting (`5 msgs / 10s`). Fans can delete their own messages, while admins can moderate and delete any message.
- **Admin Simulator Console:** Role-gated controls (`ball`, `start`, `pause`, `resume`, `reset`, `fast_forward`) accessible when logged in as an `admin` user.

## Roles & Permissions

| Feature                                                                          |    Fan (`fan`)    | Match Admin (`admin`) |
| :------------------------------------------------------------------------------- | :---------------: | :-------------------: |
| Live Scoreboard, Scorecard, Overs & History                                      |        Yes        |          Yes          |
| Over Predictions, Leaderboard & Ask AI                                           |        Yes        |          Yes          |
| Crowd Chat (send messages)                                                       |        Yes        |          Yes          |
| Delete Chat Messages                                                             | Own messages only |      Any message      |
| Simulator Controls (`ball`, `start`, `pause`, `resume`, `reset`, `fast_forward`) |        No         |          Yes          |
