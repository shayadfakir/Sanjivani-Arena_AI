# Sanjivani Arena

> **Think · Answer · Compete**  
> Real-time classroom quiz platform built for **Sanjivani College of Engineering** — engineered for 50+ concurrent students with server-authoritative timers, live Socket.IO synchronization, projector mode, and PRN-verified CSV grade exports.

---

## Key Features

- **Faculty Console & Frictionless Student Join:** Dedicated faculty sign-in on `/` with 1-click live room creation and direct student join links (`/play?code=XXXXXX` + QR code) requiring only Room PIN, Name, and Roll No / PRN (no student registration needed).
- **Two Classroom Display Modes:**
  - **Projector-Only Anti-Cheat Mode (Default):** Questions & 4 option labels appear strictly on the classroom projector; student phones show 4 high-contrast color buttons (`Red ▲`, `Blue ◆`, `Yellow ●`, `Green ■`).
  - **Dual Mobile Q&A Mode:** Configurable per quiz in the Quiz Builder or toggled live in the Teacher Lobby to mirror questions & option text onto student devices.
- **Full Projector Slide Controls:** Start Quiz, Previous Question, Reveal Answer, Show Leaderboard, Skip Leaderboard → Next Question, Finish & Podium, and Exit Projector directly from `/projector/:id`.
- **Server-Authoritative Scoring & Atomic Integrity:** UTC deadline tracking, speed-bonus calculation (`70 base + up to 30 speed bonus`), automatic disconnect/refresh recovery, and duplicate-submission prevention.
- **Analytics & Audit-Ready CSV Exports:** Quiz Accuracy trends, per-question breakdown, student PRN leaderboards, and formula-injection-safe CSV downloads (`summary`, `questions`, `student`).

---

## Project Structure

```text
Sanjivani-Arena_AI/
├── apps/
│   ├── api/                        # Node.js + Express + Socket.IO + Mongoose API
│   │   ├── src/
│   │   │   ├── config/             # Environment validation, MongoDB, Winston logger
│   │   │   ├── controllers/        # Auth, Quiz, LiveSession & Analytics REST handlers
│   │   │   ├── middleware/         # JWT auth, role guards, sanitization, Zod validation
│   │   │   ├── models/             # User, Quiz, LiveSession, Submission, CoinLedger
│   │   │   ├── routes/             # Express route definitions + /api/health
│   │   │   ├── services/           # Scoring, coins & aggregation analytics
│   │   │   ├── socket/             # Real-time Socket.IO classroom state machine
│   │   │   └── utils/              # Password hashing (Argon2) & scoped JWT tokens
│   │   └── tests/                  # Integration, security & concurrency load tests
│   │
│   └── web/                        # React 18 + TypeScript + Vite + Tailwind CSS SPA
│       ├── public/
│       │   ├── brand/              # Sanjivani Arena crest & campus photography
│       │   ├── _redirects          # SPA rewrite rules (Netlify / Cloudflare Pages)
│       │   └── _headers            # Security & asset cache headers
│       ├── src/
│       │   ├── api/                # Fetch client, auto token refresh & Socket.IO client
│       │   ├── components/         # Sidebar, TopNav, AuthPortal, Modals & Illustrations
│       │   ├── config/             # Client environment validation
│       │   ├── context/            # AuthContext provider
│       │   └── pages/              # Dashboard, MyQuizzes, Builder, Lobby, Projector, Play
│       └── vercel.json             # SPA rewrite rules (Vercel)
│
├── packages/
│   └── shared/                     # Single-source-of-truth TypeScript types, constants & Zod schemas
│       ├── src/
│       │   ├── constants/          # Color tiles, room capacity limits, scoring rules
│       │   ├── schemas/            # Shared request/env Zod validators
│       │   └── types/              # Canonical API & Socket.IO contracts
│       └── tests/                  # Schema & scoring unit tests
│
├── scripts/
│   ├── seed-demo.mjs               # Seeds demo faculty account, quizzes & sample results
│   ├── backup-db.mjs               # JSON export utility for MongoDB collections
│   └── restore-db.mjs              # Database restore utility
│
├── docs/
│   ├── ARCHITECTURE.md             # System & Socket.IO architecture overview
│   ├── DEPLOYMENT.md               # Detailed production & free-tier hosting guide
│   └── SOCKET_EVENTS.md            # WebSocket event contracts
│
├── .env.example                    # Environment variables template
├── Dockerfile                      # Multi-stage Node 22 production API image
├── docker-compose.yml              # Local/VM Docker Compose stack (API + MongoDB)
├── package.json                    # npm workspaces configuration
└── tsconfig.base.json              # Shared TypeScript compiler configuration
```

---

## Tech Stack

- **Monorepo:** npm Workspaces (`packages/shared`, `apps/api`, `apps/web`)
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, Lucide Icons, QRCode
- **Backend:** Node.js 22, Express 4, Socket.IO 4, Mongoose 9, Argon2, JWT, Helmet, Zod 4
- **Database:** MongoDB (Local Community Server or MongoDB Atlas Free Tier M0)

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 20` (recommended `v22`)
- **MongoDB** local service on port `27017` (or a free MongoDB Atlas URI)

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/shayadfakir/Sanjivani-Arena_AI.git
cd Sanjivani-Arena_AI

# 2. Install all workspace dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Update MONGODB_URI and secrets in .env if needed

# 4. Seed demo faculty account and sample classroom quizzes
node scripts/seed-demo.mjs

# 5. Build shared package & start dev servers (in two terminals)
npm run build --workspace=@classquiz/shared
npm run dev:api   # Backend API + Socket.IO on http://localhost:5000
npm run dev:web   # Frontend Vite app on http://localhost:5173
```

### Demo Faculty Credentials (after seeding)
- **Email:** `teacher@classquiz.com`
- **Password:** `TeacherPass123!`

---

## Verification & Testing

```bash
# Typecheck all workspaces
npm run typecheck

# Run shared + backend integration tests (uses isolated in-memory MongoDB)
npm test

# Production build for all workspaces
npm run build
```

---

## Free Cloud Hosting Summary

Because live classrooms rely on persistent **Socket.IO WebSockets** and server-side countdown timers, host the **frontend statically** and the **API as a persistent Node.js service**:

1. **Database — MongoDB Atlas (Free M0 Tier):** 512 MB storage, free forever (`MONGODB_URI`).
2. **Backend + Socket.IO — Render.com (Free Web Service):** Persistent Node.js server with WebSocket (`wss://`) support (`apps/api`).
3. **Frontend — Vercel or Cloudflare Pages (Free Tier):** Global CDN static hosting for `apps/web/dist` (`vercel.json` and `_redirects` are already configured).

See **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)** for full step-by-step instructions, environment variable checklists, and custom domain DNS setup.

---

## Documentation

- [System Architecture](./docs/ARCHITECTURE.md)
- [Socket.IO Event Contract](./docs/SOCKET_EVENTS.md)
- [Free-Tier & Production Deployment Guide](./docs/DEPLOYMENT.md)
