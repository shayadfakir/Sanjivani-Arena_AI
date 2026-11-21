# Real-Time Socket.IO Event Specification

This document defines the authoritative real-time event contract between the ClassQuiz server and clients (Teacher, Projector, and Student).

---

## 1. Overview & Channels

Each live session belongs to a Socket.IO room identified by `session:${sessionId}`.
Within the session, clients are categorized by authorization role:
- `teacher`: Full control channel.
- `projector`: High-visibility classroom display channel.
- `student`: Low-data, color-only gameplay channel.

---

## 2. Client-to-Server Events

### `session:join`
Sent by client upon connecting to join the session room.
- **Payload:**
  ```typescript
  {
    sessionId: string;
    role: "teacher" | "student" | "projector";
    token?: string;       // JWT for teacher/student, displayToken for projector
    studentName?: string; // For display
  }
  ```
- **Acknowledgement / Response:** `session:state` or `session:error`

### `session:request-state`
Request full authoritative state reconciliation (e.g. after socket reconnect or page refresh).
- **Payload:** `{ sessionId: string }`
- **Response:** `session:state`

### `teacher:quiz-start`
Teacher begins the live quiz session from the lobby.
- **Payload:** `{ sessionId: string }`
- **Auth:** Requires teacher role with quiz ownership.
- **Response:** `quiz:started`

### `teacher:question-start`
Teacher broadcasts the next question.
- **Payload:**
  ```typescript
  {
    sessionId: string;
    questionIndex: number;
  }
  ```
- **Auth:** Requires teacher role.
- **Triggers:** `question:projector` to projector, `question:student` to students.

### `teacher:question-close`
Teacher prematurely closes question submissions before the timer expires.
- **Payload:** `{ sessionId: string; questionIndex: number }`
- **Triggers:** `question:locked` followed by `question:reveal`.

### `teacher:next-question`
Teacher moves forward to the next question or leaderboard view.
- **Payload:** `{ sessionId: string }`

### `teacher:quiz-end`
Teacher concludes the quiz.
- **Payload:** `{ sessionId: string }`
- **Triggers:** `quiz:completed` with final podium and rankings.

### `student:answer-submit`
Student taps a colored button on their phone.
- **Payload:**
  ```typescript
  {
    sessionId: string;
    questionIndex: number;
    color: "RED" | "BLUE" | "YELLOW" | "GREEN";
  }
  ```
- **Validation Rules:**
  1. Room must be in state `QUESTION_ACTIVE`.
  2. Current UTC timestamp must be `<= endsAt`.
  3. Student must not have already submitted for this `questionIndex`.
  4. Color must be one of the four valid enum colors.
- **Response:**
  - Success: `answer:accepted { questionIndex: number, color: string, submittedAt: string }`
  - Failure: `session:error { code: "ALREADY_ANSWERED" | "DEADLINE_EXCEEDED" | "INVALID_STATE", message: string }`

---

## 3. Server-to-Client Events

### `session:participant-count`
Broadcast to teacher and projector when participant count changes.
- **Payload:** `{ totalParticipants: number, activeParticipants: number }`

### `question:projector`
Sent **strictly to projector** and teacher displays.
- **Payload:**
  ```typescript
  {
    questionIndex: number;
    totalQuestions: number;
    questionText: string;
    imageUrl?: string;
    durationSeconds: number;
    endsAt: string; // ISO 8601 UTC
    options: Array<{
      color: "RED" | "BLUE" | "YELLOW" | "GREEN";
      text: string;
    }>;
  }
  ```
- **CRITICAL NOTE:** The `correctOption` is deliberately omitted until question reveal!

### `question:student`
Sent **strictly to student mobile devices**.
- **Payload:**
  ```typescript
  {
    questionIndex: number;
    totalQuestions: number;
    durationSeconds: number;
    endsAt: string; // ISO 8601 UTC
    availableColors: ["RED", "BLUE", "YELLOW", "GREEN"];
  }
  ```
- **CRITICAL ANTI-CHEATING GUARANTEE:** Contains NO question text, NO option text, and NO correct answer hints.

### `answer:accepted`
Sent directly to the submitting student socket confirming receipt.
- **Payload:**
  ```typescript
  {
    questionIndex: number;
    color: "RED" | "BLUE" | "YELLOW" | "GREEN";
    submittedAt: string;
  }
  ```

### `question:locked`
Broadcast when the server timer reaches `endsAt` or teacher closes the question. All submission forms on mobile are locked.
- **Payload:** `{ questionIndex: number }`

### `question:reveal`
Broadcast to projector and students revealing the correct answer.
- **Payload:**
  ```typescript
  {
    questionIndex: number;
    correctColor: "RED" | "BLUE" | "YELLOW" | "GREEN";
    correctOptionText: string;
    explanation?: string;
    distribution: {
      RED: number;
      BLUE: number;
      YELLOW: number;
      GREEN: number;
      unanswered: number;
    };
  }
  ```

### `leaderboard:update`
Broadcast after score calculation.
- **Payload:**
  ```typescript
  {
    questionIndex: number;
    topParticipants: Array<{
      rank: number;
      studentId: string;
      displayName: string;
      questionPoints: number;
      totalPoints: number;
      coins: number;
      isCurrentUser?: boolean;
    }>;
    userRank?: {
      rank: number;
      questionPoints: number;
      totalPoints: number;
      coins: number;
    };
  }
  ```

### `quiz:completed`
Broadcast upon quiz termination.
- **Payload:**
  ```typescript
  {
    sessionId: string;
    finalPodium: Array<{
      rank: 1 | 2 | 3;
      displayName: string;
      totalPoints: number;
      coins: number;
    }>;
    totalQuestions: number;
    classAverageScore: number;
  }
  ```

### `session:error`
Sent when an action is rejected or invalid.
- **Payload:**
  ```typescript
  {
    code: string;
    message: string;
  }
  ```
