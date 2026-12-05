# System Architecture Specification

## 1. Monorepo Structure

```
QUIZ-APP/
├── apps/
│   ├── api/                     # Node.js + Express + Socket.IO Backend
│   │   ├── src/
│   │   │   ├── config/          # Environment validation, database, logger
│   │   │   ├── controllers/     # REST controllers (auth, quiz, session, result)
│   │   │   ├── middleware/      # Auth, role check, rate limit, error handler
│   │   │   ├── models/          # Mongoose database schemas & indexes
│   │   │   ├── services/        # Business logic (scoring, ledger, room manager)
│   │   │   ├── socket/          # Real-time event handlers & state machine
│   │   │   └── utils/           # Timer, crypto, token helpers
│   │   └── tests/               # Unit, integration, and socket state tests
│   │
│   └── web/                     # React + Vite + TypeScript Frontend
│       ├── src/
│       │   ├── api/             # API client & React Query hooks
│       │   ├── components/      # UI components (shadcn/ui style), Layouts
│       │   ├── context/         # Auth, Socket, and Session React contexts
│       │   ├── pages/           # Landing, Auth, Dashboard, QuizBuilder,
│       │   │                    # Lobby, Projector, Student Mobile, Results
│       │   └── routes/          # Protected role-based route definitions
│       └── public/
│
├── packages/
│   └── shared/                  # Shared Domain Logic, Types & Schemas
│       ├── src/
│       │   ├── constants/       # Answer colors, scoring constants, limits
│       │   ├── schemas/         # Zod schemas (auth, quiz, session, env)
│       │   └── types/           # Canonical TypeScript interfaces & DTOs
│
├── docs/                        # Specifications, Guides, and Test Plans
├── package.json                 # Monorepo workspaces definition
├── PROJECT_STATUS.md            # Living progress tracker
├── CHANGELOG.md                 # Change ledger
└── DECISIONS.md                 # Architecture Decision Records (ADRs)
```

## 2. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client Tier
        T[Teacher Laptop / Browser]
        P[Classroom Projector / TV View]
        S1[Student Phone 1]
        S2[Student Phone 2]
        SN[Student Phone 50+]
    end

    subgraph Application Tier [Single Persistent Node.js Process]
        HTTP[Express.js REST API]
        SIO[Socket.IO Real-Time Engine]
        SM[Session State Machine & Room Registry]
        SC[Scoring & Ledger Service]
        TM[Server-Authoritative Timer]
        AUTH[Auth & Permission Middleware]
    end

    subgraph Persistence Tier
        DB[(MongoDB Database / Atlas M0)]
        IDX1[Unique Submissions Index]
        IDX2[Active Room Codes Index]
        LEDGER[Immutable Coin / Point Ledger]
    end

    T -->|REST API & Teacher Socket| HTTP
    T -->|Control Actions| SIO
    P -->|Projector Socket Token| SIO
    S1 & S2 & SN -->|Mobile Socket Events| SIO

    HTTP --> AUTH
    SIO --> SM
    SM --> TM
    SIO --> SC
    SC --> DB
    SM --> DB
    HTTP --> DB
```

## 3. Anti-Cheating & Data Separation Protocol

```mermaid
sequenceDiagram
    autonumber
    participant Teacher as Teacher Controller
    participant Server as Server Quiz Engine
    participant Projector as Classroom Projector
    participant Student as Student Mobile (50 Devices)

    Note over Teacher,Student: Question Start Phase
    Teacher->>Server: teacher:question-start { sessionId, questionIndex }
    Server->>Server: Start Server Timer (endsAt = UTC now + duration)
    Server->>Server: Compute Color-to-Option Map (e.g. Red=OptionB, Blue=OptionA...)
    
    Server-->>Projector: question:projector { questionText, optionsWithColors, endsAt, duration }
    Server-->>Student: question:student { questionNumber, endsAt, totalQuestions }
    Note over Student: Student receives ONLY 4 color buttons. NO question or answer text!

    Note over Teacher,Student: Answering Phase
    Student->>Server: student:answer-submit { color: "BLUE", clientTime }
    Server->>Server: Check if UTC now <= endsAt (reject if late)
    Server->>Server: Check atomic submission uniqueness
    Server-->>Student: answer:accepted { submittedColor: "BLUE", receivedAt }
    Server-->>Projector: session:answer-count { answeredCount: 42, totalCount: 50 }

    Note over Teacher,Student: Question Reveal & Leaderboard Phase
    Server->>Server: Timer expires -> question:locked
    Server-->>Student: question:locked
    Server-->>Projector: question:reveal { correctColor: "GREEN", correctOptionId: "B", distribution }
    Server->>Server: Calculate scores (70 base + speed bonus) & persist ledger
    Server-->>Projector: leaderboard:update { topParticipants, questionAccuracy }
    Server-->>Student: student:personal-score { pointsEarned, totalPoints, coins }
```

## 4. Concurrency & Performance Strategy (50 Concurrent Students)

1. **Lightweight Socket Payloads**: Student answer events are minimal JSON payloads (`{ color: "RED" }`), minimizing bandwidth and JSON parsing overhead.
2. **In-Memory Active Session Cache with Asynchronous DB Sync**:
   - Submissions are queued in-memory and committed atomically to MongoDB with bulk operations or immediate atomic `$setOnInsert`.
   - The server maintains active session memory structures for O(1) response validation and instant leaderboard sorting.
3. **No Heavy Per-Tick Broadcasts**: The server broadcasts countdown deadlines once (`endsAt`). Clients run local high-precision `requestAnimationFrame` or interval countdowns synced to the server `endsAt`. The server only transmits state transition events (`question:start`, `question:locked`, `question:reveal`, `leaderboard:update`).


## 5. Scoring & Coin Ledger Architecture

ClassQuiz implements an authoritative, linear-decay speed scoring model:
- **Base Points:** 70 points for any correct answer.
- **Speed Bonus:** Up to 30 points awarded proportionally to remaining question duration:
  $$\text{speedBonus} = \left\lfloor 30 \times \frac{\text{remainingTimeMs}}{\text{totalDurationMs}} \right\rfloor$$
- **Incorrect Answer:** 0 points and 0 coins.
- **Persistence & Idempotency:** The `CoinLedger` model maintains an immutable transaction audit log indexed by `{ sessionId: 1, questionId: 1, studentId: 1 }` ensuring exact-once coin issuance even under network retries.

## 6. Analytics, Telemetry & CSV Export Engine

1. **MongoDB Aggregation Pipelines:** Summary statistics (average accuracy, score distribution, time-series participation) are aggregated using indexed queries on `LiveSession` and `Submission` models, preventing out-of-memory overhead.
2. **Formula Injection Neutralization:**
   - Any string value beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` is escaped with a leading single quote (`'`), ensuring downloaded CSV files cannot execute malicious macros or DDE commands in Microsoft Excel or Google Sheets.
3. **Role & Tenant Isolation:**
   - Teachers can only view sessions they conducted and students who attended their sessions.
   - Students can only view their own performance trends and question review history.

## 7. Security, Rate Limiting & Abuse Prevention Architecture

1. **NoSQL Injection Neutralization (`mongoSanitize`):**
   - Recursively traverses `req.body`, `req.query`, and `req.params`, removing or blocking any key that begins with `$` or contains `.`.
2. **Rate Limiting Middleware:**
   - **Authentication Sliding-Window Limiter:** 20 requests per 15-minute window per IP targeting `/api/auth/login` and `/api/auth/register`.
   - **General REST API Limiter:** 600 requests per 15-minute window per IP across all endpoints.
   - **Socket.IO Handshake Limiter:** Maximum 120 handshakes per minute per IP to prevent connection flooding.
3. **Socket Submission Debouncing:**
   - Rapid answer submissions per socket are debounced (250ms threshold), neutralizing replay scripts and multi-click race conditions.
4. **Session Privacy & Display Token Isolation:**
   - Sensitive display tokens and internal socket IDs are strictly stripped from student-facing session queries (`GET /api/sessions/:id`). Only the session owner teacher or display bearer token can access the classroom projector view.
