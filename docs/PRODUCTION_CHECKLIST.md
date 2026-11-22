# ClassQuiz — Production Launch & Deployment Checklist

- **Project:** ClassQuiz ("Play. Answer. Compete. Win.")
- **Release Version:** 1.0.0 (Phase 10 Production Release)
- **Target Concurrency:** 50 simultaneous classroom students per live session
- **Audit Date:** 2026-11-22

---

## 1. Security & Credentials Pre-Flight

- [x] **No Secrets Committed:** `.gitignore` includes `.env`, `.env.local`, `.env.*.local`, and build artifacts.
- [x] **Safe `.env.example`:** Valid placeholders for `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `PROJECTOR_SECRET`, `MONGODB_URI`.
- [x] **Strong Cryptography:** Argon2id utilized for password hashing; SHA-256 for refresh token fingerprints.
- [x] **JWT Expiration & Rotation:** Short-lived access tokens (15m–1d) with single-use refresh token rotation and database-backed invalidation on logout.
- [x] **RBAC Enforcement:** `requireAuth`, `requireTeacher`, and `requireStudent` protecting all sensitive REST routes.
- [x] **NoSQL Injection Neutralized:** `mongoSanitize` middleware recursively cleans `$` and `.` operators on incoming payloads.
- [x] **CSV Formula Injection Protected:** All CSV exports (`summary`, `questions`, `students`) prepend `'` to cells starting with `=`, `+`, `-`, `@`, `\t`, `\r`.
- [x] **Session Privacy:** `displayToken` strictly stripped from student responses; socket IDs scrubbed.
- [x] **Rate Limiting Active:** `authRateLimiter` (20 attempts / 15 min), `apiRateLimiter` (600 / 15 min), Socket handshake limiter (120 / min).
- [x] **Anti-Cheating Data Separation:** Student socket payloads contain ONLY color choices (`red`, `blue`, `yellow`, `green`). Zero question text or option text sent to student devices.

---

## 2. Backend & Real-Time Engine (Node.js & Socket.IO)

- [x] **Persistent Process Hosting:** Configured for persistent container / VM hosting (Render / Fly.io / OCI Always Free / Railway). *Never deployed as serverless functions.*
- [x] **Port Binding:** Defaults to `PORT=5000` or process environment `$PORT` with `HOST=0.0.0.0`.
- [x] **CORS Configuration:** Configured to accept `CLIENT_URL` (including comma-separated production origins) with `credentials: true`.
- [x] **Socket.IO Transports:** Explicitly configured with `transports: ['websocket', 'polling']` with 10s ping intervals and 5s ping timeouts.
- [x] **Submission Debounce:** 250ms per-socket debounce preventing double-click race conditions and packet flooding.
- [x] **Health Check Endpoint:** `GET /api/health` exposes HTTP 200 with database readiness, uptime, and RSS/heap memory telemetry.
- [x] **Graceful Shutdown:** Intercepts `SIGINT` and `SIGTERM`, closes HTTP listeners, disconnects MongoDB, with a 10s failsafe force-exit timer.

---

## 3. Database & Persistence (MongoDB Atlas M0 / Self-Hosted)

- [x] **Connection Resilience:** Mongoose connection manager with auto-reconnect listeners (`reconnected`, `disconnected`, `error`).
- [x] **Unique Indexes Verified:**
  - `User`: `{ email: 1 }` (unique)
  - `LiveSession`: `{ roomCode: 1 }` (unique for active sessions)
  - `Submission`: `{ sessionId: 1, questionId: 1, studentId: 1 }` (unique compound index preventing duplicate answers)
  - `CoinLedger`: `{ sessionId: 1, questionId: 1, studentId: 1 }` (unique compound index guaranteeing exact-once coin issuance)
- [x] **Query Performance Indexes:** Indexes on `creatorId`, `teacherId`, `endedAt`, `subject` for sub-50ms analytics aggregations.
- [x] **Free-Tier Limits Monitored:** Database storage (< 512 MB) and connection limits (< 500 connections) documented.
- [x] **Automated Backup & Restore Scripts:** `scripts/backup-db.mjs` and `scripts/restore-db.mjs` ready for operator usage.

---

## 4. Frontend & User Experience (React + Vite SPA)

- [x] **SPA Routing Fallback:** `apps/web/public/_redirects` configured with `/* /index.html 200` for Cloudflare Pages / Netlify / Vercel.
- [x] **Security & Caching Headers:** `apps/web/public/_headers` configured with `X-Frame-Options`, `X-Content-Type-Options`, and immutable asset caching.
- [x] **Responsive Mobile Interface:** Color button grid optimized for portrait mobile screens from 320px to 480px width.
- [x] **Projector / Classroom TV Interface:** Dark high-contrast theme, large readable typography, and native browser fullscreen toggle (`F11` or on-screen button).
- [x] **Bundle Optimization:** Code-split Vite production build:
  - HTML: 0.59 kB
  - CSS: 41.2 kB (7.3 kB gzip)
  - JS: 485 kB (130 kB gzip)

---

## 5. Live Classroom Environment Pre-Flight

- [x] **Wi-Fi Readiness:** Ensure school Wi-Fi supports 50 concurrent device associations on the classroom access point.
- [x] **Cellular Hotspot Fallback:** Teacher smartphone configured as mobile hotspot in case school Wi-Fi enforces client isolation or UDP/WebSocket packet filtering.
- [x] **QR Code & Room Code Visibility:** Large 6-character room code and QR code rendered prominently on the teacher lobby and projector view.
- [x] **Reconnection Tolerance:** If a student browser refreshes, their active question timer and submitted state are seamlessly restored.
