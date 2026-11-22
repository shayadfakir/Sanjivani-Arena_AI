import type { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Quiz } from '../models/Quiz.js';
import { LiveSession } from '../models/LiveSession.js';
import { Submission } from '../models/Submission.js';
import { generateRoomCode, generateDisplayToken } from '../utils/tokens.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { CreateSessionInput } from '@classquiz/shared';

export async function createSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { quizId, settings } = req.body as CreateSessionInput;

    if (!mongoose.Types.ObjectId.isValid(quizId)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const quiz = await Quiz.findOne({
      _id: quizId,
      creatorId: teacherId,
    });

    if (!quiz) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    if (!quiz.questions || quiz.questions.length === 0) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Cannot start a live session for a quiz with no questions. Add questions first.',
      });
      return;
    }

    // Generate unique 6-character room code with collision prevention
    let roomCode = '';
    let isUnique = false;
    let attempts = 0;

    while (!isUnique && attempts < 10) {
      attempts++;
      roomCode = generateRoomCode();
      const existing = await LiveSession.findOne({
        roomCode,
        state: { $nin: ['COMPLETED', 'CANCELLED'] },
      });
      if (!existing) {
        isUnique = true;
      }
    }

    if (!isUnique) {
      res.status(500).json({
        error: 'Server Error',
        message: 'Failed to generate a unique room code. Please try again.',
      });
      return;
    }

    const sessionId = new mongoose.Types.ObjectId();
    const displayToken = generateDisplayToken(sessionId.toString());

    const session = await LiveSession.create({
      _id: sessionId,
      roomCode,
      quizId: quiz._id,
      quizTitle: quiz.title,
      teacherId: new mongoose.Types.ObjectId(teacherId),
      state: 'WAITING', // Lobby opens immediately
      currentQuestionIndex: -1,
      totalQuestions: quiz.questions.length,
      settings: {
        allowSpeedBonus: settings?.allowSpeedBonus ?? true,
        leaderboardDurationSeconds: settings?.leaderboardDurationSeconds ?? 6,
        maxParticipants: settings?.maxParticipants ?? 60,
        autoAdvanceQuestions: settings?.autoAdvanceQuestions ?? false,
        allowLateJoin: settings?.allowLateJoin ?? false,
      },
      displayToken,
      participants: [],
    });

    res.status(201).json({
      session: {
        id: session._id.toString(),
        roomCode: session.roomCode,
        quizId: session.quizId.toString(),
        quizTitle: session.quizTitle,
        state: session.state,
        totalQuestions: session.totalQuestions,
        displayToken: session.displayToken,
        settings: session.settings,
        participantsCount: 0,
        activeParticipantsCount: 0,
        createdAt: session.createdAt.toISOString(),
      },
      roomCode: session.roomCode,
      displayToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Session ID' });
      return;
    }

    const session = await LiveSession.findById(id).lean();

    if (!session) {
      res.status(404).json({ error: 'Not Found', message: 'Session not found' });
      return;
    }

    const isHostTeacher = Boolean(req.user?.sub && session.teacherId.toString() === req.user.sub);
    const isAuthorizedProjector = Boolean(req.projector?.sessionId === session._id.toString());
    const isPrivileged = isHostTeacher || isAuthorizedProjector;

    const activeParticipants = (session.participants || []).filter((p) => p.isOnline).length;
    const sanitizedParticipants = isPrivileged
      ? session.participants
      : (session.participants || []).map((p) => ({
          studentId: p.studentId.toString(),
          displayName: p.displayName,
          isOnline: p.isOnline,
        }));

    res.status(200).json({
      session: {
        id: session._id.toString(),
        roomCode: session.roomCode,
        quizId: session.quizId.toString(),
        quizTitle: session.quizTitle,
        teacherId: session.teacherId.toString(),
        state: session.state,
        currentQuestionIndex: session.currentQuestionIndex,
        totalQuestions: session.totalQuestions,
        settings: session.settings,
        ...(isPrivileged ? { displayToken: session.displayToken } : {}),
        participantsCount: session.participants?.length || 0,
        activeParticipantsCount: activeParticipants,
        participants: sanitizedParticipants,
        createdAt: session.createdAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getSessionByCode(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { roomCode } = req.params;

    if (!roomCode || roomCode.length !== 6) {
      res.status(400).json({ error: 'Bad Request', message: 'Room code must be exactly 6 characters' });
      return;
    }

    const session = await LiveSession.findOne({
      roomCode: roomCode.toUpperCase(),
      state: { $in: ['CREATED', 'WAITING', 'IN_PROGRESS', 'PAUSED'] },
    }).lean();

    if (!session) {
      res.status(404).json({
        error: 'Not Found',
        message: 'No active session found for this room code',
      });
      return;
    }

    const activeParticipants = (session.participants || []).filter((p) => p.isOnline).length;

    res.status(200).json({
      session: {
        id: session._id.toString(),
        roomCode: session.roomCode,
        quizTitle: session.quizTitle,
        state: session.state,
        totalQuestions: session.totalQuestions,
        participantsCount: session.participants?.length || 0,
        activeParticipantsCount: activeParticipants,
        maxParticipants: session.settings.maxParticipants,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Session ID' });
      return;
    }

    const session = await LiveSession.findOne({
      _id: id,
      teacherId,
    });

    if (!session) {
      res.status(404).json({ error: 'Not Found', message: 'Session not found or unauthorized' });
      return;
    }

    session.state = 'CANCELLED';
    session.endedAt = new Date();
    await session.save();

    res.status(200).json({
      message: 'Session cancelled successfully',
      sessionId: id,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSessionResults(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Session ID' });
      return;
    }

    const session = await LiveSession.findOne({ _id: id, teacherId }).lean();
    if (!session) {
      res.status(404).json({ error: 'Not Found', message: 'Session not found or unauthorized' });
      return;
    }

    const quiz = await Quiz.findById(session.quizId).lean();
    const submissions = await Submission.find({ sessionId: id }).lean();

    // Calculate ranked student summaries with deterministic tie-breaking
    const sorted = [...(session.participants || [])].sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if ((b.correctAnswersCount || 0) !== (a.correctAnswersCount || 0)) {
        return (b.correctAnswersCount || 0) - (a.correctAnswersCount || 0);
      }
      return a.displayName.localeCompare(b.displayName);
    });

    const totalQuestions = session.totalQuestions || quiz?.questions?.length || 1;
    const studentPerformance = sorted.map((p, idx) => {
      const correctCount = p.correctAnswersCount || 0;
      const accuracy = Math.round((correctCount / totalQuestions) * 100);
      const avgResponse = p.totalResponseTimeMs ? Math.round(p.totalResponseTimeMs / totalQuestions) : 0;
      return {
        rank: idx + 1,
        studentId: p.studentId.toString(),
        displayName: p.displayName,
        totalScore: p.totalScore,
        totalCoins: p.totalCoins,
        correctAnswersCount: correctCount,
        accuracyPercentage: accuracy,
        averageResponseTimeMs: avgResponse,
      };
    });

    // Question-wise breakdown
    const questionAnalytics = (quiz?.questions || []).map((q, qIdx) => {
      const qSubs = submissions.filter((s) => s.questionIndex === qIdx);
      const qCorrect = qSubs.filter((s) => s.isCorrect).length;
      const accuracy = qSubs.length > 0 ? Math.round((qCorrect / qSubs.length) * 100) : 0;
      const avgTime = qSubs.length > 0 ? Math.round(qSubs.reduce((acc, s) => acc + s.responseTimeMs, 0) / qSubs.length) : 0;

      return {
        questionIndex: qIdx,
        questionNumber: qIdx + 1,
        questionText: q.text,
        totalSubmissions: qSubs.length,
        correctCount: qCorrect,
        accuracyPercentage: accuracy,
        averageResponseTimeMs: avgTime,
      };
    });

    const totalScoreSum = studentPerformance.reduce((acc, s) => acc + s.totalScore, 0);
    const classAverageScore = studentPerformance.length > 0 ? Math.round(totalScoreSum / studentPerformance.length) : 0;

    res.status(200).json({
      session: {
        id: session._id.toString(),
        roomCode: session.roomCode,
        quizTitle: session.quizTitle,
        state: session.state,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        totalParticipants: session.participants?.length || 0,
        classAverageScore,
      },
      rankings: studentPerformance,
      questionAnalytics,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportSessionCSV(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Session ID' });
      return;
    }

    const session = await LiveSession.findOne({ _id: id, teacherId }).lean();
    if (!session) {
      res.status(404).json({ error: 'Not Found', message: 'Session not found or unauthorized' });
      return;
    }

    const quiz = await Quiz.findById(session.quizId).lean();
    const submissions = await Submission.find({ sessionId: id }).lean();

    const sorted = [...(session.participants || [])].sort((a, b) => b.totalScore - a.totalScore);
    const totalQuestions = session.totalQuestions || quiz?.questions?.length || 1;

    // Header row
    const headers = [
      'Rank',
      'Student Name',
      'Total Points',
      'Coins Earned',
      'Correct Answers',
      'Accuracy %',
      'Avg Response Time (ms)',
    ];

    // Add per-question columns
    for (let i = 0; i < totalQuestions; i++) {
      headers.push(`Q${i + 1} Points`, `Q${i + 1} Correct`);
    }

    const rows: string[] = [headers.join(',')];

    for (let idx = 0; idx < sorted.length; idx++) {
      const p = sorted[idx];
      const correctCount = p.correctAnswersCount || 0;
      const accuracy = Math.round((correctCount / totalQuestions) * 100);
      const avgTime = p.totalResponseTimeMs ? Math.round(p.totalResponseTimeMs / totalQuestions) : 0;

      const row = [
        idx + 1,
        `"${p.displayName.replace(/"/g, '""')}"`,
        p.totalScore,
        p.totalCoins,
        correctCount,
        `${accuracy}%`,
        avgTime,
      ];

      for (let i = 0; i < totalQuestions; i++) {
        const sub = submissions.find(
          (s) => s.studentId.toString() === p.studentId.toString() && s.questionIndex === i
        );
        row.push(sub ? sub.totalPoints : 0);
        row.push(sub ? (sub.isCorrect ? 'YES' : 'NO') : 'NO_ANSWER');
      }

      rows.push(row.join(','));
    }

    const csvContent = rows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="classquiz_${session.roomCode}_report.csv"`
    );
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
}
