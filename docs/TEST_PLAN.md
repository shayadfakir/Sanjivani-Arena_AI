# Comprehensive Test & Quality Assurance Plan

## 1. Testing Philosophy
ClassQuiz is built with zero-tolerance for:
- Data loss or duplicate score accumulation.
- Cheating via client payload inspection.
- Server lockups under 50 simultaneous student connections.
- Out-of-sync timers across classroom screens.

Every phase requires explicit verification before advancing.

---

## 2. Testing Levels

### Level 1: Unit & Schema Tests
- **Shared Schemas:** Validate Zod schemas against valid and malicious/malformed inputs (auth payloads, quiz definitions, room codes, submissions).
- **Scoring Algorithm:** Unit test scoring mathematics:
  - 100% speed bonus (0 ms elapsed time) -> 100 points.
  - 50% speed bonus (half duration elapsed) -> 85 points.
  - 0% speed bonus (deadline edge) -> 70 points.
  - Incorrect answer -> 0 points.
  - Speed bonus disabled toggle -> exactly 70 points for any correct answer.
- **Cryptographic & Code Generation:** Room code generator collision testing and display token validation.

### Level 2: API & Integration Tests
- **Authentication:** Registration, login, JWT issuance, token expiration, role-based authorization (Teacher vs. Student).
- **Quiz Management:** CRUD operations, question reordering, input validation (at least 2 options, valid correct option index).
- **Session Lifecycle:** Room creation, code generation, lobby joining, capacity enforcement.
- **Persistence & Idempotency:** Duplicate submission rejection at database level.

### Level 3: Real-Time State Machine & WebSocket Tests
- **Timer Authority:** Ensure answers received at `endsAt + 1ms` are rejected.
- **Data Leak Prevention:** Verify student socket receives no question/option text.
- **Reconnection & State Recovery:**
  - Student refreshes mobile browser mid-question -> receives active countdown and preserved submitted status.
  - Teacher refreshes laptop -> rejoins session with master control state intact.
  - Projector refreshes -> restores current question or leaderboard.

### Level 4: 50-Student Concurrency & Burst Load Test
- **Tooling:** Automated load script using Artillery / k6 / headless Node.js virtual student agents.
- **Scenario:**
  1. 1 Teacher creates a room.
  2. 1 Projector joins via display token.
  3. 50 Virtual Student sockets connect simultaneously within a 5-second window.
  4. Teacher triggers `teacher:question-start`.
  5. Measure time for all 50 students to receive `question:student` payload.
  6. All 50 students submit answers within a burst window (simulating real classroom response times from 1s to 15s).
  7. 5 Virtual students attempt duplicate answers (verify all 5 rejected).
  8. Teacher triggers `question-close` and `reveal`.
  9. Measure leaderboard broadcast arrival latency across all 50 clients.
  10. Verify database ledger integrity: exactly 50 submissions, correct score counts, no duplicate coin ledger records.

**Acceptance Criteria for 50 Students:**
- 100% of answer submissions recorded without dropped packets.
- 0 duplicate submissions allowed.
- Sub-100ms event delivery latency on local/LAN conditions; sub-300ms on cloud deployment.
- Server CPU < 60% and RAM usage stable throughout session.

---

## 3. Test Execution Commands

```bash
# Monorepo typecheck
npm run typecheck

# Unit & integration tests
npm test

# 50-Student Load Test (Phase 9)
npm run test:load --workspace=@classquiz/api
```


### Level 5: Analytics, Telemetry & CSV Formula Injection Tests
- **Metrics Accuracy:** Total quizzes created, completed, unique student counts, average score, and accuracy % computed against actual MongoDB records.
- **Date & Scope Filtering:** Verification of `7d`, `30d`, `90d`, `custom`, `quizId`, and `subject` filters.
- **Question Difficulty Tagging:** Automatic detection of easiest (highest accuracy) and hardest (lowest accuracy) questions.
- **CSV Formula Injection:** Injection payloads (e.g., `=cmd|' /C calc'!A0`, `+12345`, `@SUM(A1:A10)`) are strictly neutralized with leading single quote `'`.
- **RBAC & Privacy:** Rejection of unauthorized cross-teacher or cross-student access attempts with 403 Forbidden or 404 Not Found.
- **Empty & Edge Datasets:** Verification that zero participants or zero submissions yield 0% rather than `NaN` or division-by-zero errors.
