# CHANGELOG

All notable changes to the ClassQuiz project will be documented in this file.

## [0.1.0] - 2026-11-21

### Phase 0: Repository Inspection & Architectural Specifications (Verified)
- **Summary**: Inspected empty workspace, initialized Git repository, verified Node.js v24.5.0 and npm 11.5.1, and authored complete architectural specifications.
- **Files Created**:
  - `README.md`
  - `PROJECT_STATUS.md`
  - `CHANGELOG.md`
  - `DECISIONS.md`
  - `.env.example`, `.env`, `.env.test`
  - `tsconfig.base.json`
  - `package.json`
  - `docs/ARCHITECTURE.md`
  - `docs/SOCKET_EVENTS.md`
  - `docs/TEST_PLAN.md`
  - `docs/DEPLOYMENT.md`
- **Decisions Recorded**:
  - DECISION 001: Monorepo with npm workspaces.
  - DECISION 002: Strict anti-cheating color-only mobile payload separation.
  - DECISION 003: Server-authoritative timer & atomic answer acceptance.
  - DECISION 004: Pure scoring algorithm (70 base + 30 speed bonus) and immutable coin ledger.
  - DECISION 005: Projector display authorization via scoped short-lived tokens.

### Phase 1: Monorepo Setup, Shared Types, Tooling & Environment Validation (Verified)
- **Summary**: Implemented npm workspaces with TypeScript, shared domain logic and Zod validation, Express + Socket.IO API with environment validation, and Vite + React + Tailwind frontend.
- **Packages & Apps Implemented**:
  - `packages/shared`:
    - Domain constants (`ANSWER_COLORS`, `COLOR_CONFIGS`, `SCORING_RULES`, `APP_LIMITS`).
    - Pure scoring function `calculateQuestionScore` with linear speed decay and speed bonus toggle.
    - Canonical TypeScript types for Auth, Quiz, LiveSession, Socket Events, Scoring, and Results.
    - Strict Zod validation schemas (`RegisterSchema`, `LoginSchema`, `CreateQuizSchema`, `QuestionSchema`, `JoinSessionSchema`, `SubmitAnswerSchema`, `ServerEnvSchema`, `ClientEnvSchema`).
    - Unit tests (`tests/scoring.test.mjs`, `tests/schemas.test.mjs`) — 12 tests passed.
  - `apps/api`:
    - Environment validation engine (`src/config/env.ts`) using Zod with startup error messages.
    - Structured Winston logging (`src/config/logger.ts`).
    - System health check endpoint (`src/routes/health.ts`) reporting uptime, memory, and status.
    - Express server with Helmet, CORS allowlist, and attached Socket.IO server (`src/server.ts`).
    - Graceful process termination handlers for SIGTERM/SIGINT.
    - Integration tests (`tests/env.test.ts`, `tests/health.test.ts`) — 6 tests passed.
  - `apps/web`:
    - React 18 + Vite + TypeScript application with Tailwind CSS theme configuration.
    - Client environment validation (`src/config/env.ts`).
    - Responsive landing layout highlighting the 3 core roles (Teacher, Projector, Student Mobile) and live API health status.
    - Vite production build verified (zero bundling errors, 210kB gzipped bundle).
- **Test Evidence**:
  - `npm run typecheck`: 0 TypeScript errors across monorepo.
  - `npm test`: 18 tests passing across `packages/shared` and `apps/api`.
  - `npm run build`: All workspaces successfully compiled into `dist/`.
- **Completion Percentage**: 3% → 28%
- **Next Actions**: Proceed to Phase 2 (Database models, Argon2 password hashing, JWT authentication, and role authorization).
