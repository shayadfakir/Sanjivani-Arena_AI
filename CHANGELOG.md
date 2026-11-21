# CHANGELOG

All notable changes to the ClassQuiz project will be documented in this file.

## [0.2.0] - 2026-11-21

### Phase 2: Database, Authentication & Role Permissions (Verified)
- **Summary**: Implemented Mongoose models, Argon2id password hashing, JWT access/refresh token rotation, database token invalidation on logout, role-based access control, fixed high-severity Zod vulnerability, and added 13 integration tests.
- **Files Created/Modified**:
  - `apps/api/src/config/database.ts`: Mongoose connection manager with reconnection events and graceful shutdown.
  - `apps/api/src/models/User.ts`: User schema with `email`, `passwordHash`, `role`, `coins`, and strict `passwordHash` stripping in `toJSON`.
  - `apps/api/src/models/Quiz.ts`: Quiz schema with embedded 4-option questions, timers, and creator indexes.
  - `apps/api/src/models/LiveSession.ts`: LiveSession schema with roomCode, state, and settings.
  - `apps/api/src/models/Submission.ts`: Submission schema with compound unique index `{ sessionId: 1, questionId: 1, studentId: 1 }`.
  - `apps/api/src/models/CoinLedger.ts`: Immutable coin transaction ledger with compound unique index `{ sessionId: 1, questionId: 1, studentId: 1 }`.
  - `apps/api/src/models/RefreshToken.ts`: Database-backed refresh token model with SHA-256 token hashing and MongoDB TTL auto-expiry.
  - `apps/api/src/utils/password.ts`: Native Argon2id password hashing and constant-time verification.
  - `apps/api/src/utils/tokens.ts`: JWT access token issuance, refresh token rotation, display tokens, room codes.
  - `apps/api/src/middleware/auth.ts`: `requireAuth`, `requireTeacher`, `requireStudent`, `requireProjectorOrTeacher`.
  - `apps/api/src/middleware/validate.ts`: Request validation using Zod schemas.
  - `apps/api/src/controllers/auth.controller.ts`: Controllers for register, login, refresh, logout, and getMe.
  - `apps/api/src/routes/auth.ts`: Authentication router.
  - `apps/api/tests/auth.test.ts`: Integration test suite with MongoDB in-memory server.
- **Vulnerability Remediation**:
  - Investigated `zod <4.6.6` high-severity advisory (GHSA-mrhx-c7xc-m3w5).
  - Safely updated `zod` to `^4.6.7` across monorepo and adapted schema default syntax and `error.issues`.
  - `npm audit` verified with **0 vulnerabilities**.
- **Test Evidence**:
  - Total tests passing: 32 tests (12 shared, 20 API).
  - 13 authentication & authorization integration tests passed:
    - Teacher registration & student registration.
    - Duplicate email rejection (409 Conflict).
    - Invalid email & weak password rejection (400 Bad Request).
    - Login success & incorrect password rejection (401 Unauthorized).
    - GET /api/auth/me profile retrieval.
    - Expired access token rejection (401 Unauthorized).
    - Role authorization checks (teacher route allows teacher, rejects student with 403; student route allows student, rejects teacher with 403).
    - Refresh token rotation (old token invalidated on rotation, replay attacks rejected with 401).
    - Logout invalidation (revoked refresh tokens immediately rejected on subsequent use with 401).
- **Completion Percentage**: 28% → 36%
- **Next Phase**: Phase 3 (Teacher Dashboard, Quiz CRUD & Builder).

---

## [0.1.0] - 2026-11-21

### Phase 0: Repository Inspection & Architectural Specifications (Verified)
- **Summary**: Inspected workspace, initialized Git, authored architectural specifications and decision records.

### Phase 1: Monorepo Setup, Shared Types, Tooling & Environment Validation (Verified)
- **Summary**: Implemented npm workspaces with TypeScript, shared domain logic, Zod validation, Express + Socket.IO server with environment validation, and Vite + React + Tailwind frontend.
