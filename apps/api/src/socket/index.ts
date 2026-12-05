import type { Server as SocketIOServer, Socket } from 'socket.io';
import mongoose from 'mongoose';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  JwtPayload,
  ProjectorTokenPayload,
  AnswerColor,
  ProjectorQuestionDTO,
  StudentQuestionDTO,
  LeaderboardItem,
} from '@classquiz/shared';
import { calculateQuestionScore } from '@classquiz/shared';
import { verifyAccessToken, verifyDisplayToken } from '../utils/tokens.js';
import { LiveSession } from '../models/LiveSession.js';
import { Quiz } from '../models/Quiz.js';
import { Submission } from '../models/Submission.js';
import { CoinLedger } from '../models/CoinLedger.js';
import { creditCoins } from '../services/coin.service.js';
import { calculateLeaderboard } from '../services/leaderboard.service.js';
import { logger } from '../config/logger.js';

export interface CustomSocketData {
  user?: JwtPayload;
  projector?: ProjectorTokenPayload;
  role?: 'teacher' | 'student' | 'projector';
  sessionId?: string;
}

export type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, CustomSocketData>;
export type TypedServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, CustomSocketData>;

// In-Memory Active Timers per Session (Authoritative Server Timers)
const activeQuestionTimers = new Map<string, NodeJS.Timeout>();
const activeProgressionTimers = new Map<string, NodeJS.Timeout>();
const pausedRemainingMs = new Map<string, number>();

// Rate limiter for room code attempts (sliding window: max 10 attempts per minute per socket)
const attemptTracker = new Map<string, { count: number; firstAttempt: number }>();
const handshakeTracker = new Map<string, { count: number; firstAttempt: number }>();
const submissionDebounceTracker = new Map<string, number>();

function isRateLimited(identifier: string): boolean {
  const now = Date.now();
  const record = attemptTracker.get(identifier);

  if (!record) {
    attemptTracker.set(identifier, { count: 1, firstAttempt: now });
    return false;
  }

  if (now - record.firstAttempt > 60000) {
    // Reset window
    attemptTracker.set(identifier, { count: 1, firstAttempt: now });
    return false;
  }

  record.count++;
  return record.count > 10;
}

function isHandshakeRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = handshakeTracker.get(ip);
  if (!record) {
    handshakeTracker.set(ip, { count: 1, firstAttempt: now });
    return false;
  }
  if (now - record.firstAttempt > 60000) {
    handshakeTracker.set(ip, { count: 1, firstAttempt: now });
    return false;
  }
  record.count++;
  return record.count > 120;
}

// -------------------------------------------------------------
// Core Question Engine Functions
// -------------------------------------------------------------

export async function startQuestion(
  io: TypedServer,
  sessionId: string,
  questionIndex: number
): Promise<void> {
  try {
    const session = await LiveSession.findById(sessionId);
    if (!session || session.state !== 'IN_PROGRESS') return;

    const quiz = await Quiz.findById(session.quizId);
    if (!quiz || !quiz.questions || questionIndex >= quiz.questions.length) return;

    // Clear any previous pending timers for this session
    if (activeQuestionTimers.has(sessionId)) {
      clearTimeout(activeQuestionTimers.get(sessionId)!);
      activeQuestionTimers.delete(sessionId);
    }
    if (activeProgressionTimers.has(sessionId)) {
      clearTimeout(activeProgressionTimers.get(sessionId)!);
      activeProgressionTimers.delete(sessionId);
    }
    pausedRemainingMs.delete(sessionId);

    const q = quiz.questions[questionIndex];
    const durationSeconds = q.durationSeconds || 30;
    const now = new Date();
    const endsAt = new Date(now.getTime() + durationSeconds * 1000);

    // Assign standard colors to question options
    const colors: AnswerColor[] = ['RED', 'BLUE', 'YELLOW', 'GREEN'];
    const colorMapping = q.options.map((opt, idx) => ({
      color: colors[idx % colors.length],
      optionId: opt.id,
      text: opt.text,
    }));

    session.currentQuestionIndex = questionIndex;
    session.currentQuestionState = 'QUESTION_ACTIVE';
    session.currentQuestionStartedAt = now;
    session.currentQuestionEndsAt = endsAt;
    session.colorMapping = colorMapping;
    await session.save();

    const activeParticipants = session.participants.filter((p) => p.isOnline).length;
    const roomName = `session:${sessionId}`;

    // 1. Separate Payload for Projector / Teacher
    const projectorDTO: ProjectorQuestionDTO = {
      questionNumber: questionIndex + 1,
      totalQuestions: session.totalQuestions,
      questionText: q.text,
      imageUrl: q.imageUrl,
      durationSeconds,
      endsAt: endsAt.toISOString(),
      options: colorMapping.map((m) => ({
        color: m.color,
        text: m.text,
      })),
      participantCount: activeParticipants,
      submissionCount: 0,
    };

    // 2. Student Payload - conditionally includes question text if showQuestionsOnStudentDevice is enabled
    const studentDTO: StudentQuestionDTO = {
      questionNumber: questionIndex + 1,
      totalQuestions: session.totalQuestions,
      availableColors: colors,
      durationSeconds,
      endsAt: endsAt.toISOString(),
      hasSubmitted: false,
      ...(session.settings.showQuestionsOnStudentDevice
        ? {
            questionText: q.text,
            imageUrl: q.imageUrl,
            options: colorMapping.map((m) => ({ color: m.color, text: m.text })),
          }
        : {}),
    };

    // Broadcast to respective role channels
    io.to(`session:${sessionId}:projector`).emit('question:projector', projectorDTO);
    io.to(`session:${sessionId}:teacher`).emit('question:projector', projectorDTO);
    io.to(`session:${sessionId}:student`).emit('question:student', studentDTO);

    // Broadcast general lifecycle sync to the whole room
    io.to(roomName).emit('question:started', {
      questionIndex,
      totalQuestions: session.totalQuestions,
      durationSeconds,
      endsAt: endsAt.toISOString(),
    });

    io.to(roomName).emit('question:progress', {
      answeredCount: 0,
      totalParticipants: activeParticipants,
    });

    io.to(roomName).emit('question:timer-sync', {
      questionIndex,
      remainingSeconds: durationSeconds,
      serverTime: now.toISOString(),
      endsAt: endsAt.toISOString(),
      isPaused: false,
    });

    // Schedule authoritative server timeout to lock question
    const timeout = setTimeout(() => {
      lockQuestion(io, sessionId, questionIndex);
    }, durationSeconds * 1000 + 100);

    activeQuestionTimers.set(sessionId, timeout);
  } catch (err) {
    logger.error('Error starting question:', err);
  }
}

export async function lockQuestion(
  io: TypedServer,
  sessionId: string,
  questionIndex: number
): Promise<void> {
  try {
    const session = await LiveSession.findById(sessionId);
    if (!session) return;

    // Idempotency check: don't lock if already locked or advanced
    if (
      session.currentQuestionIndex !== questionIndex ||
      session.currentQuestionState !== 'QUESTION_ACTIVE'
    ) {
      return;
    }

    if (activeQuestionTimers.has(sessionId)) {
      clearTimeout(activeQuestionTimers.get(sessionId)!);
      activeQuestionTimers.delete(sessionId);
    }

    session.currentQuestionState = 'QUESTION_LOCKED';
    await session.save();

    const submissionCount = await Submission.countDocuments({
      sessionId: session._id,
      questionIndex,
    });

    const roomName = `session:${sessionId}`;
    io.to(roomName).emit('question:locked', {
      questionIndex,
      totalSubmissions: submissionCount,
    });

    // Automatically reveal answers after 1 second
    const revealTimeout = setTimeout(() => {
      revealAnswer(io, sessionId, questionIndex);
    }, 1000);

    activeProgressionTimers.set(sessionId, revealTimeout);
  } catch (err) {
    logger.error('Error locking question:', err);
  }
}

export async function revealAnswer(
  io: TypedServer,
  sessionId: string,
  questionIndex: number
): Promise<void> {
  try {
    const session = await LiveSession.findById(sessionId);
    if (!session || session.currentQuestionIndex !== questionIndex) return;

    const quiz = await Quiz.findById(session.quizId);
    if (!quiz || !quiz.questions[questionIndex]) return;

    session.currentQuestionState = 'ANSWER_REVEALED';
    await session.save();

    const q = quiz.questions[questionIndex];
    const correctOption = q.options.find((o) => o.id === q.correctOptionId);
    const correctColor =
      session.colorMapping?.find((m) => m.optionId === q.correctOptionId)?.color || 'RED';

    const submissions = await Submission.find({
      sessionId: session._id,
      questionIndex,
    });

    const activeParticipants = session.participants.filter((p) => p.isOnline).length;
    const distribution: Record<AnswerColor, number> & { unanswered: number } = {
      RED: 0,
      BLUE: 0,
      YELLOW: 0,
      GREEN: 0,
      unanswered: Math.max(0, activeParticipants - submissions.length),
    };

    for (const sub of submissions) {
      if (sub.submittedColor in distribution) {
        distribution[sub.submittedColor as AnswerColor]++;
      }
    }

    const roomName = `session:${sessionId}`;
    const revealPayload = {
      questionIndex,
      correctColor,
      correctOptionText: correctOption?.text || '',
      explanation: q.explanation,
      distribution,
    };

    io.to(roomName).emit('question:revealed', revealPayload);
    io.to(roomName).emit('question:reveal', revealPayload);

    // Calculate leaderboard rankings with deterministic tie-breaking
    const { rankings } = calculateLeaderboard(session, submissions, questionIndex);
    await session.save();

    // Send private individual score to each student
    const roomSockets = await io.in(roomName).fetchSockets();
    for (const s of roomSockets) {
      if (s.data.role === 'student' && s.data.user?.sub) {
        const studentId = s.data.user.sub;
        const sub = submissions.find((subDoc) => subDoc.studentId.toString() === studentId);
        const rankItem = rankings.find((r) => r.studentId === studentId);
        const participant = session.participants.find((p) => p.studentId.toString() === studentId);

        s.emit('student:personal-score', {
          isCorrect: sub?.isCorrect ?? false,
          questionPoints: sub?.totalPoints ?? 0,
          totalPoints: participant ? participant.totalScore : 0,
          coins: participant ? participant.totalCoins : 0,
          rank: rankItem ? rankItem.rank : rankings.length,
          streak: participant ? participant.streak : 0,
        });

        s.emit('student:result', {
          isCorrect: sub?.isCorrect ?? false,
          basePoints: sub?.basePoints ?? 0,
          speedBonus: sub?.speedBonus ?? 0,
          totalPoints: participant ? participant.totalScore : 0,
          currentRank: rankItem ? rankItem.rank : rankings.length,
          rankDelta: rankItem?.rankDelta || 0,
          streak: participant ? participant.streak : 0,
          totalCoins: participant ? participant.totalCoins : 0,
        });
      }
    }

    // Schedule leaderboard transition after 3.5 seconds
    const lbTimeout = setTimeout(() => {
      showLeaderboard(io, sessionId, questionIndex);
    }, 3500);

    activeProgressionTimers.set(sessionId, lbTimeout);
  } catch (err) {
    logger.error('Error revealing answer:', err);
  }
}

export async function showLeaderboard(
  io: TypedServer,
  sessionId: string,
  questionIndex: number
): Promise<void> {
  try {
    const session = await LiveSession.findById(sessionId);
    if (!session || session.currentQuestionIndex !== questionIndex) return;

    session.currentQuestionState = 'LEADERBOARD';
    await session.save();

    const submissions = await Submission.find({
      sessionId: session._id,
      questionIndex,
    });

    const { topParticipants, stats } = calculateLeaderboard(session, submissions, questionIndex);
    await session.save();

    const roomName = `session:${sessionId}`;
    const lbPayload = {
      questionIndex,
      topParticipants,
      totalSubmissions: stats.submittedCount,
      correctCount: stats.correctCount,
      averageResponseTimeMs: stats.averageResponseTimeMs,
    };

    io.to(roomName).emit('leaderboard:updated', lbPayload);
    io.to(roomName).emit('leaderboard:update', {
      questionIndex,
      topParticipants,
    });

    // Check automatic progression to next question or session completion
    const isLastQuestion = questionIndex + 1 >= session.totalQuestions;

    if (session.settings.autoAdvanceQuestions) {
      const durationMs = (session.settings.leaderboardDurationSeconds || 7) * 1000;

      const progressTimeout = setTimeout(() => {
        if (isLastQuestion) {
          completeSession(io, sessionId);
        } else {
          startQuestion(io, sessionId, questionIndex + 1);
        }
      }, durationMs);

      activeProgressionTimers.set(sessionId, progressTimeout);
    } else if (isLastQuestion) {
      // If last question and manual progression, schedule session completion after leaderboard
      const finishTimeout = setTimeout(() => {
        completeSession(io, sessionId);
      }, (session.settings.leaderboardDurationSeconds || 8) * 1000);

      activeProgressionTimers.set(sessionId, finishTimeout);
    }
  } catch (err) {
    logger.error('Error displaying leaderboard:', err);
  }
}

export async function completeSession(io: TypedServer, sessionId: string): Promise<void> {
  try {
    const session = await LiveSession.findById(sessionId);
    if (!session || session.state === 'COMPLETED') return;

    // Clear any pending timers before completing
    if (activeQuestionTimers.has(sessionId)) {
      clearTimeout(activeQuestionTimers.get(sessionId)!);
      activeQuestionTimers.delete(sessionId);
    }
    if (activeProgressionTimers.has(sessionId)) {
      clearTimeout(activeProgressionTimers.get(sessionId)!);
      activeProgressionTimers.delete(sessionId);
    }
    pausedRemainingMs.delete(sessionId);

    session.state = 'COMPLETED';
    session.currentQuestionState = 'SESSION_COMPLETED';
    session.endedAt = new Date();
    await session.save();

    const sorted = [...session.participants].sort(
      (a, b) => b.totalScore - a.totalScore || b.totalCoins - a.totalCoins
    );

    const podium: Array<{
      rank: 1 | 2 | 3;
      studentId: string;
      displayName: string;
      totalPoints: number;
      coins: number;
    }> = [];

    if (sorted[0]) podium.push({ rank: 1, studentId: sorted[0].studentId.toString(), displayName: sorted[0].displayName, totalPoints: sorted[0].totalScore, coins: sorted[0].totalCoins });
    if (sorted[1]) podium.push({ rank: 2, studentId: sorted[1].studentId.toString(), displayName: sorted[1].displayName, totalPoints: sorted[1].totalScore, coins: sorted[1].totalCoins });
    if (sorted[2]) podium.push({ rank: 3, studentId: sorted[2].studentId.toString(), displayName: sorted[2].displayName, totalPoints: sorted[2].totalScore, coins: sorted[2].totalCoins });

    const totalPointsSum = session.participants.reduce((acc, p) => acc + p.totalScore, 0);
    const classAverageScore = session.participants.length > 0 ? Math.round(totalPointsSum / session.participants.length) : 0;

    const roomName = `session:${sessionId}`;
    const completedPayload = {
      sessionId,
      podium,
      totalParticipants: session.participants.length,
      classAverageScore,
    };

    const { rankings } = calculateLeaderboard(session, [], session.totalQuestions - 1);

    io.to(roomName).emit('leaderboard:final', {
      sessionId,
      podium,
      rankings,
      totalParticipants: session.participants.length,
      classAverageScore,
    });

    io.to(roomName).emit('session:completed', completedPayload);
    io.to(roomName).emit('quiz:completed', completedPayload);
  } catch (err) {
    logger.error('Error completing session:', err);
  }
}

// -------------------------------------------------------------
// Socket Initialization
// -------------------------------------------------------------

export function initSocket(io: TypedServer): void {
  // 1. Authentication Middleware
  io.use((socket, next) => {
    try {
      const clientIp = socket.handshake.address || socket.id;
      if (isHandshakeRateLimited(clientIp)) {
        return next(new Error('AUTHENTICATION_ERROR: Connection rate limit exceeded'));
      }

      const token =
        (socket.handshake.auth?.token as string) ||
        (socket.handshake.query?.token as string) ||
        (socket.handshake.headers?.authorization?.replace(/^Bearer\s+/, '') as string);

      if (!token) {
        return next(new Error('AUTHENTICATION_ERROR: Token required'));
      }

      // Try verifying user JWT
      try {
        const userPayload = verifyAccessToken(token);
        socket.data.user = userPayload;
        socket.data.role = userPayload.role;
        return next();
      } catch {
        // Fallback: try verifying as projector display token
        try {
          const projectorPayload = verifyDisplayToken(token);
          socket.data.projector = projectorPayload;
          socket.data.role = 'projector';
          socket.data.sessionId = projectorPayload.sessionId;
          return next();
        } catch {
          return next(new Error('AUTHENTICATION_ERROR: Invalid or expired token'));
        }
      }
    } catch (err: any) {
      return next(new Error(`AUTHENTICATION_ERROR: ${err.message}`));
    }
  });

  // 2. Connection Handler
  io.on('connection', (socket: TypedSocket) => {
    logger.info(`Socket connected: ${socket.id} (Role: ${socket.data.role})`);

    // Handle student or teacher or projector joining a session
    socket.on('session:join', async (payload, callback) => {
      try {
        const { roomCode, displayName } = payload;
        const socketId = socket.id;

        if (isRateLimited(socket.handshake.address || socket.id)) {
          const err = { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' };
          socket.emit('session:error', err);
          callback?.({ success: false, error: err.message });
          return;
        }

        if (!roomCode || roomCode.length !== 6) {
          const err = { code: 'INVALID_ROOM_CODE', message: 'Room code must be exactly 6 characters.' };
          socket.emit('session:error', err);
          callback?.({ success: false, error: err.message });
          return;
        }

        const normalizedCode = roomCode.toUpperCase().trim();
        const session = await LiveSession.findOne({
          roomCode: normalizedCode,
        });

        if (!session) {
          const err = { code: 'SESSION_NOT_FOUND', message: 'Room code not found or session does not exist.' };
          socket.emit('session:error', err);
          callback?.({ success: false, error: err.message });
          return;
        }

        // Check if session has already ended or been cancelled
        if (session.state === 'COMPLETED' || session.state === 'CANCELLED') {
          const err = { code: 'SESSION_ENDED', message: 'This live session has already ended.' };
          socket.emit('session:error', err);
          callback?.({ success: false, error: err.message });
          return;
        }

        const sessionIdStr = session._id.toString();
        const roomName = `session:${sessionIdStr}`;

        // Role-specific join logic
        if (socket.data.role === 'student') {
          const studentId = socket.data.user!.sub;
          const studentName = displayName || socket.data.user!.name || 'Student';
          const studentPrn = socket.data.user?.prn || (payload as any).prn || '';

          if (session.state === 'IN_PROGRESS' && !session.settings.allowLateJoin) {
            const isExisting = session.participants.some(
              (p) => p.studentId.toString() === studentId
            );
            if (!isExisting) {
              const err = { code: 'LATE_JOIN_DISALLOWED', message: 'Quiz is in progress and late joining is not permitted.' };
              socket.emit('session:error', err);
              callback?.({ success: false, error: err.message });
              return;
            }
          }

          const existingParticipantIndex = session.participants.findIndex(
            (p) => p.studentId.toString() === studentId
          );

          if (existingParticipantIndex >= 0) {
            session.participants[existingParticipantIndex].isOnline = true;
            session.participants[existingParticipantIndex].socketId = socketId;
            if (displayName) {
              session.participants[existingParticipantIndex].displayName = displayName;
            }
            if (studentPrn && !session.participants[existingParticipantIndex].prn) {
              session.participants[existingParticipantIndex].prn = studentPrn;
            }
          } else {
            if (session.participants.length >= session.settings.maxParticipants) {
              const err = { code: 'SESSION_FULL', message: 'Session has reached maximum participants limit.' };
              socket.emit('session:error', err);
              callback?.({ success: false, error: err.message });
              return;
            }

            session.participants.push({
              studentId: new mongoose.Types.ObjectId(studentId),
              displayName: studentName,
              prn: studentPrn,
              joinedAt: new Date(),
              isOnline: true,
              socketId,
              totalScore: 0,
              totalCoins: 0,
              streak: 0,
            });
          }

          await session.save();

          socket.data.sessionId = sessionIdStr;
          socket.join(roomName);
          socket.join(`session:${sessionIdStr}:student`);

          const activeCount = session.participants.filter((p) => p.isOnline).length;
          const totalCount = session.participants.length;

          callback?.({
            success: true,
            session: {
              id: sessionIdStr,
              roomCode: session.roomCode,
              state: session.state,
              quizTitle: session.quizTitle,
              totalQuestions: session.totalQuestions,
            },
          });

          socket.emit('session:joined', {
            sessionId: sessionIdStr,
            roomCode: session.roomCode,
            state: session.state,
            studentName,
            quizTitle: session.quizTitle,
            totalQuestions: session.totalQuestions,
          });

          io.to(roomName).emit('session:participant-count', {
            totalParticipants: totalCount,
            activeParticipants: activeCount,
          });

          io.to(roomName).emit('session:participant-status', {
            studentId,
            displayName: studentName,
            prn: studentPrn,
            isOnline: true,
          });

          io.to(roomName).emit('session:participants-list', {
            participants: session.participants.map((p) => ({
              studentId: p.studentId.toString(),
              displayName: p.displayName,
              prn: p.prn,
              isOnline: p.isOnline,
            })),
          });

          // State & Active Question Recovery for Reconnecting Student
          if (
            session.state === 'IN_PROGRESS' &&
            session.currentQuestionState === 'QUESTION_ACTIVE' &&
            session.currentQuestionEndsAt
          ) {
            const existingSubmission = await Submission.findOne({
              sessionId: session._id,
              questionIndex: session.currentQuestionIndex,
              studentId,
            });

            const remainingSeconds = Math.max(
              0,
              Math.round((session.currentQuestionEndsAt.getTime() - Date.now()) / 1000)
            );

            const studentReconnectDTO: StudentQuestionDTO = {
              questionNumber: session.currentQuestionIndex + 1,
              totalQuestions: session.totalQuestions,
              availableColors: ['RED', 'BLUE', 'YELLOW', 'GREEN'],
              durationSeconds: remainingSeconds,
              endsAt: session.currentQuestionEndsAt.toISOString(),
              hasSubmitted: Boolean(existingSubmission),
            };

            // If showQuestionsOnStudentDevice, load quiz to get question text
            if (session.settings.showQuestionsOnStudentDevice && session.colorMapping) {
              const reconnectQuiz = await Quiz.findById(session.quizId);
              if (reconnectQuiz && reconnectQuiz.questions[session.currentQuestionIndex]) {
                const rq = reconnectQuiz.questions[session.currentQuestionIndex];
                studentReconnectDTO.questionText = rq.text;
                studentReconnectDTO.imageUrl = rq.imageUrl;
                studentReconnectDTO.options = session.colorMapping.map((m) => ({
                  color: m.color,
                  text: m.text,
                }));
              }
            }

            socket.emit('question:student', studentReconnectDTO);

            if (existingSubmission) {
              socket.emit('answer:accepted', {
                questionIndex: session.currentQuestionIndex,
                color: existingSubmission.submittedColor,
                submittedAt: existingSubmission.submittedAt.toISOString(),
              });
            }
          }
        } else if (socket.data.role === 'teacher') {
          if (session.teacherId.toString() !== socket.data.user!.sub) {
            const err = { code: 'UNAUTHORIZED', message: 'You are not the host teacher of this session.' };
            socket.emit('session:error', err);
            callback?.({ success: false, error: err.message });
            return;
          }

          socket.data.sessionId = sessionIdStr;
          socket.join(roomName);
          socket.join(`session:${sessionIdStr}:teacher`);

          const activeCount = session.participants.filter((p) => p.isOnline).length;
          const totalCount = session.participants.length;

          callback?.({
            success: true,
            session: {
              id: sessionIdStr,
              roomCode: session.roomCode,
              state: session.state,
              quizTitle: session.quizTitle,
              totalQuestions: session.totalQuestions,
              participantsCount: totalCount,
              activeParticipantsCount: activeCount,
            },
          });

          socket.emit('session:participants-list', {
            participants: session.participants.map((p) => ({
              studentId: p.studentId.toString(),
              displayName: p.displayName,
              prn: p.prn,
              isOnline: p.isOnline,
            })),
          });

          // State Recovery for Teacher Refresh / Reconnect during active quiz
          if (
            session.state === 'IN_PROGRESS' &&
            session.currentQuestionIndex >= 0
          ) {
            const quiz = await Quiz.findById(session.quizId);
            if (quiz && quiz.questions[session.currentQuestionIndex]) {
              const q = quiz.questions[session.currentQuestionIndex];
              const submissionCount = await Submission.countDocuments({
                sessionId: session._id,
                questionIndex: session.currentQuestionIndex,
              });

              if (session.currentQuestionState === 'QUESTION_ACTIVE' && session.currentQuestionEndsAt) {
                socket.emit('question:projector', {
                  questionNumber: session.currentQuestionIndex + 1,
                  totalQuestions: session.totalQuestions,
                  questionText: q.text,
                  imageUrl: q.imageUrl,
                  durationSeconds: q.durationSeconds || 30,
                  endsAt: session.currentQuestionEndsAt.toISOString(),
                  options: (session.colorMapping || []).map((m) => ({
                    color: m.color,
                    text: m.text,
                  })),
                  participantCount: activeCount,
                  submissionCount,
                });
                socket.emit('question:progress', {
                  answeredCount: submissionCount,
                  totalParticipants: activeCount,
                });
              } else if (session.currentQuestionState === 'LEADERBOARD') {
                const { topParticipants, stats } = calculateLeaderboard(session, [], session.currentQuestionIndex);
                socket.emit('leaderboard:updated', {
                  questionIndex: session.currentQuestionIndex,
                  topParticipants,
                  totalSubmissions: stats.submittedCount,
                  correctCount: stats.correctCount,
                  averageResponseTimeMs: stats.averageResponseTimeMs,
                });
              }
            }
          }
        } else if (socket.data.role === 'projector') {
          if (socket.data.projector?.sessionId !== sessionIdStr) {
            const err = { code: 'UNAUTHORIZED', message: 'Projector token does not match this session.' };
            socket.emit('session:error', err);
            callback?.({ success: false, error: err.message });
            return;
          }

          socket.data.sessionId = sessionIdStr;
          socket.join(roomName);
          socket.join(`session:${sessionIdStr}:projector`);

          const activeCount = session.participants.filter((p) => p.isOnline).length;
          const totalCount = session.participants.length;

          callback?.({
            success: true,
            session: {
              id: sessionIdStr,
              roomCode: session.roomCode,
              state: session.state,
              quizTitle: session.quizTitle,
              totalQuestions: session.totalQuestions,
              participantsCount: totalCount,
              activeParticipantsCount: activeCount,
            },
          });

          socket.emit('session:participants-list', {
            participants: session.participants.map((p) => ({
              studentId: p.studentId.toString(),
              displayName: p.displayName,
              prn: p.prn,
              isOnline: p.isOnline,
            })),
          });

          // State Recovery for Projector Refresh
          if (session.state === 'IN_PROGRESS' && session.currentQuestionIndex >= 0) {
            if (session.currentQuestionState === 'QUESTION_ACTIVE' && session.currentQuestionEndsAt) {
              const quiz = await Quiz.findById(session.quizId);
              if (quiz && quiz.questions[session.currentQuestionIndex]) {
                const q = quiz.questions[session.currentQuestionIndex];
                const submissionCount = await Submission.countDocuments({
                  sessionId: session._id,
                  questionIndex: session.currentQuestionIndex,
                });

                socket.emit('question:projector', {
                  questionNumber: session.currentQuestionIndex + 1,
                  totalQuestions: session.totalQuestions,
                  questionText: q.text,
                  imageUrl: q.imageUrl,
                  durationSeconds: q.durationSeconds || 30,
                  endsAt: session.currentQuestionEndsAt.toISOString(),
                  options: (session.colorMapping || []).map((m) => ({
                    color: m.color,
                    text: m.text,
                  })),
                  participantCount: activeCount,
                  submissionCount,
                });
                socket.emit('question:progress', {
                  answeredCount: submissionCount,
                  totalParticipants: activeCount,
                });
              }
            } else if (session.currentQuestionState === 'LEADERBOARD') {
              const { topParticipants, stats } = calculateLeaderboard(
                session,
                [],
                session.currentQuestionIndex
              );
              socket.emit('leaderboard:updated', {
                questionIndex: session.currentQuestionIndex,
                topParticipants,
                totalSubmissions: stats.submittedCount,
                correctCount: stats.correctCount,
                averageResponseTimeMs: stats.averageResponseTimeMs,
              });
            }
          }
        }
      } catch (err: any) {
        logger.error('Error during session:join:', err);
        socket.emit('session:error', { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred while joining.' });
        callback?.({ success: false, error: 'Internal server error' });
      }
    });

    // Request State
    socket.on('session:request-state', async ({ sessionId }) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(sessionId)) return;

        const session = await LiveSession.findById(sessionId).lean();
        if (!session) return;

        const activeParticipants = (session.participants || []).filter((p) => p.isOnline).length;

        socket.emit('session:state', {
          sessionId: session._id.toString(),
          roomCode: session.roomCode,
          state: session.state,
          currentQuestionIndex: session.currentQuestionIndex,
          totalQuestions: session.totalQuestions,
          participantsCount: session.participants?.length || 0,
          activeParticipantsCount: activeParticipants,
          quizTitle: session.quizTitle,
          currentQuestionStartedAt: session.currentQuestionStartedAt?.toISOString(),
          currentQuestionEndsAt: session.currentQuestionEndsAt?.toISOString(),
        });
      } catch (err) {
        logger.error('Error handling session:request-state:', err);
      }
    });

    // Helper: Authorize either the host teacher or the authenticated projector display for this session
    const authorizeController = async (sessionId: string) => {
      if (socket.data.role === 'teacher' && socket.data.user?.sub) {
        return LiveSession.findOne({
          _id: sessionId,
          teacherId: socket.data.user.sub,
        });
      }
      if (socket.data.role === 'projector' && socket.data.projector?.sessionId === sessionId) {
        return LiveSession.findById(sessionId);
      }
      return null;
    };

    const advanceQuestion = async (sessionId: string, delta: 1 | -1) => {
      const session = await authorizeController(sessionId);
      if (!session || session.state !== 'IN_PROGRESS') return;

      if (delta === -1) {
        const prevIdx = Math.max(0, session.currentQuestionIndex - 1);
        await startQuestion(io, sessionId, prevIdx);
        return;
      }

      const nextIdx = session.currentQuestionIndex + 1;
      if (nextIdx < session.totalQuestions) {
        await startQuestion(io, sessionId, nextIdx);
      } else {
        await completeSession(io, sessionId);
      }
    };

    // 3. Teacher / Projector Controls: Start Session (moves to IN_PROGRESS and launches Q1)
    socket.on('session:teacher-start', async ({ sessionId }, callback) => {
      try {
        if (socket.data.role !== 'teacher' && socket.data.role !== 'projector') {
          callback?.({ success: false, error: 'Only teachers or the projector host can start sessions' });
          return;
        }

        const session = await authorizeController(sessionId);

        if (!session) {
          callback?.({ success: false, error: 'Session not found or unauthorized' });
          return;
        }

        if (session.state !== 'WAITING' && session.state !== 'CREATED') {
          callback?.({ success: false, error: `Cannot start a session that is currently ${session.state}` });
          return;
        }

        session.state = 'IN_PROGRESS';
        session.startedAt = new Date();
        await session.save();

        const roomName = `session:${sessionId}`;
        io.to(roomName).emit('session:started', {
          sessionId,
          state: 'IN_PROGRESS',
        });

        callback?.({ success: true });

        // Launch first question (Q1 index 0)
        await startQuestion(io, sessionId, 0);
      } catch (err: any) {
        logger.error('Error during session:teacher-start:', err);
        callback?.({ success: false, error: 'Failed to start session' });
      }
    });

    // 4. Teacher / Projector Controls: Launch Specific Question
    socket.on('teacher:question-start', async ({ sessionId, questionIndex }) => {
      const session = await authorizeController(sessionId);
      if (!session || session.state !== 'IN_PROGRESS') return;

      await startQuestion(io, sessionId, questionIndex);
    });

    // 5. Teacher / Projector Controls: Close Answering Early
    socket.on('teacher:question-close', async ({ sessionId, questionIndex }) => {
      const session = await authorizeController(sessionId);
      if (!session) return;

      await lockQuestion(io, sessionId, questionIndex);
    });

    // 6. Teacher / Projector Controls: Next / Previous Question (also skips reveal/leaderboard)
    socket.on('teacher:next-question', async ({ sessionId }) => {
      await advanceQuestion(sessionId, 1);
    });

    socket.on('teacher:previous-question', async ({ sessionId }) => {
      await advanceQuestion(sessionId, -1);
    });

    socket.on('question:next', async ({ sessionId }) => {
      await advanceQuestion(sessionId, 1);
    });

    // 7a. Teacher Controls: Toggle Student Question Display Mode
    socket.on('teacher:toggle-student-questions', async ({ sessionId, showQuestionsOnStudentDevice }) => {
      if (socket.data.role !== 'teacher') return;
      const session = await LiveSession.findOne({
        _id: sessionId,
        teacherId: socket.data.user!.sub,
      });
      if (!session) return;

      session.settings.showQuestionsOnStudentDevice = showQuestionsOnStudentDevice;
      await session.save();

      const roomName = `session:${sessionId}`;
      io.to(roomName).emit('session:settings-updated', {
        sessionId,
        showQuestionsOnStudentDevice,
      });
    });

    // 7. Teacher / Projector Controls: Manual Trigger for Leaderboard
    socket.on('teacher:show-leaderboard', async ({ sessionId }) => {
      const session = await authorizeController(sessionId);
      if (!session) return;

      await showLeaderboard(io, sessionId, session.currentQuestionIndex);
    });

    // 8. Answer Submission Engine (Supports both 'student:answer-submit' and 'answer:submit')
    const handleAnswerSubmission = async (
      payload: { sessionId: string; questionIndex: number; color: AnswerColor },
      callback?: (response: { success: boolean; error?: string }) => void
    ) => {
      try {
        if (socket.data.role !== 'student') {
          callback?.({ success: false, error: 'Only authenticated students can submit answers' });
          socket.emit('answer:rejected', { questionIndex: payload.questionIndex, reason: 'UNAUTHORIZED_ROLE' });
          return;
        }

        // Anti-flooding debounce: allow at most one answer submission per 250ms per socket
        const nowMs = Date.now();
        const lastAttempt = submissionDebounceTracker.get(socket.id) || 0;
        if (nowMs - lastAttempt < 250) {
          socket.emit('answer:rejected', { questionIndex: payload.questionIndex, reason: 'RATE_LIMITED' });
          callback?.({ success: false, error: 'Submission rate limit exceeded. Please wait a moment.' });
          return;
        }
        submissionDebounceTracker.set(socket.id, nowMs);

        const studentId = socket.data.user!.sub;
        const { sessionId, questionIndex, color } = payload;

        if (!mongoose.Types.ObjectId.isValid(sessionId)) {
          callback?.({ success: false, error: 'Invalid Session ID' });
          return;
        }

        const session = await LiveSession.findById(sessionId);
        if (!session) {
          callback?.({ success: false, error: 'Session not found' });
          return;
        }

        // Verify session is active
        if (session.state !== 'IN_PROGRESS') {
          socket.emit('answer:rejected', { questionIndex, reason: 'SESSION_NOT_ACTIVE' });
          callback?.({ success: false, error: 'Session is not currently active' });
          return;
        }

        // Verify question matches current question and state
        if (
          session.currentQuestionIndex !== questionIndex ||
          session.currentQuestionState !== 'QUESTION_ACTIVE'
        ) {
          socket.emit('answer:rejected', { questionIndex, reason: 'QUESTION_NOT_ACTIVE' });
          callback?.({ success: false, error: 'Question is not active for submissions' });
          return;
        }

        // Authoritative Server Deadline Check (Allow 1000ms network buffer)
        const now = Date.now();
        const deadline = new Date(session.currentQuestionEndsAt!).getTime();
        if (now > deadline + 1000) {
          socket.emit('answer:rejected', { questionIndex, reason: 'LATE_SUBMISSION' });
          callback?.({ success: false, error: 'Question deadline has expired' });
          return;
        }

        // Verify color mapping
        const mapped = session.colorMapping?.find((m) => m.color === color);
        if (!mapped) {
          socket.emit('answer:rejected', { questionIndex, reason: 'INVALID_COLOR' });
          callback?.({ success: false, error: 'Invalid color option' });
          return;
        }

        // Check if student has already submitted for this question
        const existing = await Submission.findOne({
          sessionId: session._id,
          questionIndex,
          studentId,
        });

        if (existing) {
          socket.emit('answer:rejected', { questionIndex, reason: 'DUPLICATE_SUBMISSION' });
          callback?.({ success: false, error: 'You have already submitted an answer for this question' });
          return;
        }

        // Load quiz question to calculate score
        const quiz = await Quiz.findById(session.quizId);
        if (!quiz || !quiz.questions[questionIndex]) {
          callback?.({ success: false, error: 'Quiz question not found' });
          return;
        }

        const q = quiz.questions[questionIndex];
        const isCorrect = mapped.optionId === q.correctOptionId;
        const responseTimeMs = Math.max(0, now - new Date(session.currentQuestionStartedAt!).getTime());

        const scoreResult = calculateQuestionScore({
          isCorrect,
          durationSeconds: q.durationSeconds || 30,
          responseTimeMs,
          allowSpeedBonus: session.settings.allowSpeedBonus,
        });

        // Atomic submission creation in MongoDB (Protected by compound unique index)
        let submission;
        try {
          submission = await Submission.create({
            sessionId: session._id,
            questionIndex,
            questionId: q.id,
            studentId: new mongoose.Types.ObjectId(studentId),
            submittedColor: color,
            submittedOptionId: mapped.optionId,
            isCorrect,
            basePoints: scoreResult.basePoints,
            speedBonus: scoreResult.speedBonus,
            totalPoints: scoreResult.totalPoints,
            coinsEarned: scoreResult.coinsEarned,
            responseTimeMs,
            submittedAt: new Date(now),
          });
        } catch (dbErr: any) {
          if (dbErr.code === 11000) {
            // Duplicate caught by MongoDB unique index
            socket.emit('answer:rejected', { questionIndex, reason: 'DUPLICATE_SUBMISSION' });
            callback?.({ success: false, error: 'You have already submitted an answer' });
            return;
          }
          throw dbErr;
        }

        // Update participant score in session
        const participantIdx = session.participants.findIndex(
          (p) => p.studentId.toString() === studentId
        );
        if (participantIdx >= 0) {
          session.participants[participantIdx].totalScore += scoreResult.totalPoints;
          session.participants[participantIdx].totalCoins += scoreResult.coinsEarned;
          session.participants[participantIdx].totalResponseTimeMs =
            (session.participants[participantIdx].totalResponseTimeMs || 0) + responseTimeMs;
          if (isCorrect) {
            session.participants[participantIdx].streak += 1;
            session.participants[participantIdx].correctAnswersCount =
              (session.participants[participantIdx].correctAnswersCount || 0) + 1;
          } else {
            session.participants[participantIdx].streak = 0;
          }
          await session.save();

          // Idempotent Coin Ledger transaction & user balance credit
          if (scoreResult.coinsEarned > 0) {
            await creditCoins({
              studentId,
              sessionId: session._id,
              quizId: session.quizId,
              questionId: q.id,
              basePoints: scoreResult.basePoints,
              speedBonus: scoreResult.speedBonus,
              totalPoints: scoreResult.totalPoints,
              amount: scoreResult.coinsEarned,
            });

            socket.emit('coin:credited', {
              studentId,
              amount: scoreResult.coinsEarned,
              totalCoins: session.participants[participantIdx].totalCoins,
              reason: 'QUIZ_QUESTION_CORRECT',
            });
          }

          socket.emit('score:updated', {
            studentId,
            questionIndex,
            pointsEarned: scoreResult.totalPoints,
            totalScore: session.participants[participantIdx].totalScore,
          });
        }

        // Send submission confirmation to student
        socket.emit('answer:accepted', {
          questionIndex,
          color,
          submittedAt: submission.submittedAt.toISOString(),
        });
        callback?.({ success: true });

        // Broadcast updated submission progress to whole session
        const answeredCount = await Submission.countDocuments({
          sessionId: session._id,
          questionIndex,
        });
        const activeParticipants = session.participants.filter((p) => p.isOnline).length;

        const roomName = `session:${sessionId}`;
        io.to(roomName).emit('question:progress', {
          answeredCount,
          totalParticipants: activeParticipants,
        });

        // Fast-path: If all online participants have answered, lock question immediately!
        if (answeredCount >= activeParticipants && activeParticipants > 0) {
          await lockQuestion(io, sessionId, questionIndex);
        }
      } catch (err: any) {
        logger.error('Error during answer submission:', err);
        socket.emit('answer:rejected', {
          questionIndex: payload.questionIndex,
          reason: 'INTERNAL_ERROR',
        });
        callback?.({ success: false, error: 'Failed to process answer submission' });
      }
    };

    socket.on('student:answer-submit', handleAnswerSubmission);
    socket.on('answer:submit', handleAnswerSubmission);

    // 9. Teacher Controls: Pause Session (Preserving remaining time)
    socket.on('session:pause', async ({ sessionId }, callback) => {
      try {
        if (socket.data.role !== 'teacher') {
          callback?.({ success: false, error: 'Only teachers can pause sessions' });
          return;
        }

        const session = await LiveSession.findOne({
          _id: sessionId,
          teacherId: socket.data.user!.sub,
        });

        if (!session) {
          callback?.({ success: false, error: 'Session not found or unauthorized' });
          return;
        }

        if (session.state !== 'IN_PROGRESS') {
          callback?.({ success: false, error: 'Session is not currently in progress' });
          return;
        }

        // Calculate and preserve remaining milliseconds
        let remainingSeconds = 0;
        if (session.currentQuestionState === 'QUESTION_ACTIVE' && session.currentQuestionEndsAt) {
          const remainingMs = Math.max(0, session.currentQuestionEndsAt.getTime() - Date.now());
          remainingSeconds = Math.round(remainingMs / 1000);
          pausedRemainingMs.set(sessionId, remainingMs);

          if (activeQuestionTimers.has(sessionId)) {
            clearTimeout(activeQuestionTimers.get(sessionId)!);
            activeQuestionTimers.delete(sessionId);
          }
        }

        session.state = 'PAUSED';
        await session.save();

        const roomName = `session:${sessionId}`;
        io.to(roomName).emit('session:paused', {
          sessionId,
          state: 'PAUSED',
        });

        io.to(roomName).emit('question:paused', {
          questionIndex: session.currentQuestionIndex,
          remainingSeconds,
          pausedAt: new Date().toISOString(),
        });

        callback?.({ success: true });
      } catch (err: any) {
        logger.error('Error during session:pause:', err);
        callback?.({ success: false, error: 'Failed to pause session' });
      }
    });

    // 10. Teacher Controls: Resume Session (Restores authoritative timer)
    socket.on('session:resume', async ({ sessionId }, callback) => {
      try {
        if (socket.data.role !== 'teacher') {
          callback?.({ success: false, error: 'Only teachers can resume sessions' });
          return;
        }

        const session = await LiveSession.findOne({
          _id: sessionId,
          teacherId: socket.data.user!.sub,
        });

        if (!session) {
          callback?.({ success: false, error: 'Session not found or unauthorized' });
          return;
        }

        if (session.state !== 'PAUSED') {
          callback?.({ success: false, error: 'Session is not currently paused' });
          return;
        }

        let remainingSeconds = 0;
        let newEndsAt = new Date();

        if (session.currentQuestionState === 'QUESTION_ACTIVE') {
          const remainingMs = pausedRemainingMs.get(sessionId) || 10000;
          pausedRemainingMs.delete(sessionId);

          newEndsAt = new Date(Date.now() + remainingMs);
          remainingSeconds = Math.round(remainingMs / 1000);

          session.currentQuestionEndsAt = newEndsAt;

          // Reschedule authoritative question timer
          const timeout = setTimeout(() => {
            lockQuestion(io, sessionId, session.currentQuestionIndex);
          }, remainingMs + 100);

          activeQuestionTimers.set(sessionId, timeout);
        }

        session.state = 'IN_PROGRESS';
        await session.save();

        const roomName = `session:${sessionId}`;
        io.to(roomName).emit('session:resumed', {
          sessionId,
          state: 'IN_PROGRESS',
        });

        io.to(roomName).emit('question:resumed', {
          questionIndex: session.currentQuestionIndex,
          remainingSeconds,
          newEndsAt: newEndsAt.toISOString(),
        });

        io.to(roomName).emit('question:timer-sync', {
          questionIndex: session.currentQuestionIndex,
          remainingSeconds,
          serverTime: new Date().toISOString(),
          endsAt: newEndsAt.toISOString(),
          isPaused: false,
        });

        callback?.({ success: true });
      } catch (err: any) {
        logger.error('Error during session:resume:', err);
        callback?.({ success: false, error: 'Failed to resume session' });
      }
    });

    // 11. Teacher Controls: End Session
    socket.on('session:end', async ({ sessionId }, callback) => {
      try {
        if (socket.data.role !== 'teacher') {
          callback?.({ success: false, error: 'Only teachers can end sessions' });
          return;
        }

        const session = await LiveSession.findOne({
          _id: sessionId,
          teacherId: socket.data.user!.sub,
        });

        if (!session) {
          callback?.({ success: false, error: 'Session not found or unauthorized' });
          return;
        }

        if (activeQuestionTimers.has(sessionId)) {
          clearTimeout(activeQuestionTimers.get(sessionId)!);
          activeQuestionTimers.delete(sessionId);
        }
        if (activeProgressionTimers.has(sessionId)) {
          clearTimeout(activeProgressionTimers.get(sessionId)!);
          activeProgressionTimers.delete(sessionId);
        }

        await completeSession(io, sessionId);
        callback?.({ success: true });
      } catch (err: any) {
        logger.error('Error during session:end:', err);
        callback?.({ success: false, error: 'Failed to end session' });
      }
    });

    // 12. Disconnection Handler
    socket.on('disconnect', async () => {
      try {
        submissionDebounceTracker.delete(socket.id);
        const { sessionId, user, role } = socket.data;

        if (role === 'student' && sessionId && user?.sub) {
          const session = await LiveSession.findById(sessionId);
          if (session) {
            const participant = session.participants.find(
              (p) => p.studentId.toString() === user.sub && p.socketId === socket.id
            );

            if (participant) {
              participant.isOnline = false;
              await session.save();

              const roomName = `session:${sessionId}`;
              const activeCount = session.participants.filter((p) => p.isOnline).length;
              const totalCount = session.participants.length;

              io.to(roomName).emit('session:participant-status', {
                studentId: user.sub,
                displayName: participant.displayName,
                prn: participant.prn,
                isOnline: false,
              });

              io.to(roomName).emit('session:participant-count', {
                totalParticipants: totalCount,
                activeParticipants: activeCount,
              });

              io.to(roomName).emit('session:participants-list', {
                participants: session.participants.map((p) => ({
                  studentId: p.studentId.toString(),
                  displayName: p.displayName,
                  prn: p.prn,
                  isOnline: p.isOnline,
                })),
              });
            }
          }
        }
      } catch (err) {
        logger.error('Error during socket disconnect cleanup:', err);
      }
    });
  });
}
