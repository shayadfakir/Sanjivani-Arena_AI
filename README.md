# ClassQuiz

> **Play. Answer. Compete. Win.**  
> A production-grade, real-time classroom quiz platform designed for 50+ simultaneous students in a single live room.

---

## Architecture Overview

ClassQuiz uses a modern, high-performance TypeScript monorepo architecture:
- **`apps/web`**: React 18, Vite, TypeScript, Tailwind CSS, Lucide icons, TanStack Query, React Hook Form, Socket.IO Client.
- **`apps/api`**: Node.js, Express, TypeScript, Socket.IO, Mongoose (MongoDB Atlas / local), Zod validation, Argon2id password hashing, JWT Access & Rotated Refresh Tokens.
- **`packages/shared`**: Shared TypeScript types, Zod validation schemas, domain constants, and error definitions.
- **`docs`**: Technical specifications, architecture diagrams, socket event contracts, test plan, and deployment guide.

```
                    ┌─────────────────────────┐
                    │      Teacher Laptop     │
                    │   (Session Controller)  │
                    └────────────┬────────────┘
                                 │ HTTPS / WSS
                                 ▼
┌──────────────────┐      ┌─────────────┐      ┌─────────────────────────┐
│ Classroom Display│◄────►│  ClassQuiz  │◄────►│    Student Mobile UI    │
│  (Projector/TV)  │      │  Node.js API│      │   (Color-Only Buttons)  │
└──────────────────┘      └──────┬──────┘      └─────────────────────────┘
                                 │
                                 ▼
                          ┌─────────────┐
                          │   MongoDB   │
                          │   Database  │
                          └─────────────┘
```

---

## Anti-Cheating & Data Separation Guarantee

1. **Color-Only Mobile View**: During an active question, student phones only receive the question number, time remaining, and four large colored buttons (Red, Blue, Yellow, Green). Question text, option text, and correct answer are **never** delivered to student sockets.
2. **Delayed Answer Reveal**: Classroom projector displays question text and option cards, but correct answers are revealed only when the server timer closes.
3. **Server-Authoritative Timer**: Timestamps and answer acceptance deadlines are calculated on the server in UTC.
4. **Atomic Submissions**: Database unique constraints (`sessionId + questionId + studentId`) guarantee at most one answer per student per question.
5. **Secure Authentication & Session Revocation**: Passwords hashed with Argon2id; access tokens are short-lived; refresh tokens are stored hashed (SHA-256) in MongoDB and rotated on every use with replay detection and instant revocation on logout.

---

## Getting Started

### Prerequisites
- Node.js >= 20.0.0 (v24 LTS recommended)
- npm >= 10.0.0
- MongoDB instance (MongoDB Atlas free tier M0 or local MongoDB)

### Installation
```bash
# Clone and enter directory
cd QUIZ-APP

# Copy environment variables
cp .env.example .env

# Install monorepo dependencies
npm install

# Run typecheck, unit tests, and integration tests
npm run typecheck
npm test

# Run multi-scale concurrency load benchmarks (10, 30, 50, 100, 200 students)
npm run test:load --workspace=@classquiz/api

# Security vulnerability audit
npm audit

# Production build
npm run build

# Start development servers
npm run dev:api    # Starts API on http://localhost:5000
npm run dev:web    # Starts Web on http://localhost:5173

# Database backup and restore utilities
node scripts/backup-db.mjs
node scripts/restore-db.mjs ./backups/backup-<TIMESTAMP>
```

---

## Production Deployment & Operations

ClassQuiz is designed for zero-cost deployment on free-tier services:
- **Frontend**: [Cloudflare Pages](file:///docs/DEPLOYMENT.md#4-frontend-deployment-cloudflare-pages) (Unlimited bandwidth, edge CDN, SPA routing)
- **Backend API & WebSockets**: [Render.com / Fly.io / OCI Always Free VM](file:///docs/DEPLOYMENT.md#5-backend-deployment-persistent-nodejs) (Persistent Node.js process)
- **Database**: [MongoDB Atlas M0](file:///docs/DEPLOYMENT.md#2-database-setup-mongodb-atlas-m0-free-tier) (512 MB free tier)
- **Optional Custom Domain**: Full support for `.in` or `.com` custom domains with free automatic SSL.

See the complete deployment, operations, and troubleshooting runbooks:
- [Production Deployment Guide](file:///docs/DEPLOYMENT.md)
- [Production Launch Checklist](file:///docs/PRODUCTION_CHECKLIST.md)
- [Production End-to-End Test Report](file:///docs/PRODUCTION_TEST_REPORT.md)
- [Operations & Classroom Maintenance Guide](file:///docs/MAINTENANCE_GUIDE.md)

---

## Documentation

- [System Architecture](file:///docs/ARCHITECTURE.md)
- [Real-Time Socket Event Contract](file:///docs/SOCKET_EVENTS.md)
- [Phase 9 Security Hardening & Audit Report](file:///docs/PHASE_9_SECURITY_REPORT.md)
- [Phase 9 Load Testing & Benchmarking Report](file:///docs/PHASE_9_LOAD_TEST_REPORT.md)
- [Comprehensive Test Plan](file:///docs/TEST_PLAN.md)
- [Production Deployment Guide](file:///docs/DEPLOYMENT.md)
- [Production Launch Checklist](file:///docs/PRODUCTION_CHECKLIST.md)
- [Production End-to-End Test Report](file:///docs/PRODUCTION_TEST_REPORT.md)
- [Operations & Maintenance Guide](file:///docs/MAINTENANCE_GUIDE.md)
- [Living Project Status & Completion Tracker](file:///PROJECT_STATUS.md)
- [Architecture Decisions Log](file:///DECISIONS.md)
- [Changelog](file:///CHANGELOG.md)
