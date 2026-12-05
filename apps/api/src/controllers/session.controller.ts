import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Quiz } from '../models/Quiz.js';
import { LiveSession } from '../models/LiveSession.js';
import { Submission } from '../models/Submission.js';
import { generateRoomCode, generateDisplayToken, generateGuestStudentToken } from '../utils/tokens.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { CreateSessionInput } from '@classquiz/shared';
import { FastJoinSessionSchema } from '@classquiz/shared';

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
        leaderboardDurationSeconds: settings?.leaderboardDurationSeconds ?? quiz.settings?.leaderboardDurationSeconds ?? 6,
        maxParticipants: settings?.maxParticipants ?? quiz.settings?.maxParticipants ?? 60,
        autoAdvanceQuestions: settings?.autoAdvanceQuestions ?? false,
        allowLateJoin: settings?.allowLateJoin ?? false,
        showQuestionsOnStudentDevice: settings?.showQuestionsOnStudentDevice ?? quiz.settings?.showQuestionsOnStudentDevice ?? false,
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

export async function fastJoinSession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parseResult = FastJoinSessionSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        error: 'Bad Request',
        message: parseResult.error.issues[0]?.message || 'Invalid join parameters',
      });
      return;
    }

    const { roomCode, displayName, prn } = parseResult.data;
    const normalizedCode = roomCode.toUpperCase().trim();
    const cleanName = displayName.trim();
    const cleanPrn = prn?.trim() || '';

    const session = await LiveSession.findOne({
      roomCode: normalizedCode,
      state: { $in: ['CREATED', 'WAITING', 'IN_PROGRESS'] },
    });

    if (!session) {
      res.status(404).json({
        error: 'Not Found',
        message: 'No active session found with this room code or the session has ended',
      });
      return;
    }

    if (session.state === 'IN_PROGRESS' && !session.settings.allowLateJoin) {
      const existing = session.participants.find(
        (p) =>
          (cleanPrn && p.prn && p.prn.toLowerCase() === cleanPrn.toLowerCase()) ||
          p.displayName.toLowerCase() === cleanName.toLowerCase()
      );
      if (!existing) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'Quiz is already in progress and late joining is not permitted',
        });
        return;
      }
    }

    // Check capacity
    if (session.participants.length >= session.settings.maxParticipants) {
      const existing = session.participants.find(
        (p) =>
          (cleanPrn && p.prn && p.prn.toLowerCase() === cleanPrn.toLowerCase()) ||
          p.displayName.toLowerCase() === cleanName.toLowerCase()
      );
      if (!existing) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'Classroom session is full. Maximum participant limit reached.',
        });
        return;
      }
    }

    // Check PRN collision: if cleanPrn provided, check if someone else is using it
    if (cleanPrn) {
      const prnMatch = session.participants.find(
        (p) => p.prn && p.prn.toLowerCase() === cleanPrn.toLowerCase()
      );
      if (prnMatch) {
        // If display name matches, allow rejoining!
        if (prnMatch.displayName.toLowerCase() === cleanName.toLowerCase()) {
          prnMatch.isOnline = true;
          await session.save();
          const token = generateGuestStudentToken({
            studentId: prnMatch.studentId.toString(),
            name: prnMatch.displayName,
            prn: cleanPrn,
            sessionId: session._id.toString(),
          });

          res.status(200).json({
            token,
            sessionId: session._id.toString(),
            roomCode: session.roomCode,
            studentId: prnMatch.studentId.toString(),
            displayName: prnMatch.displayName,
            prn: cleanPrn,
            quizTitle: session.quizTitle,
            state: session.state,
            totalQuestions: session.totalQuestions,
            isRejoin: true,
          });
          return;
        } else {
          res.status(409).json({
            error: 'Conflict',
            message: `A student with Roll No / PRN "${cleanPrn}" has already joined as "${prnMatch.displayName}". Please check your Roll Number.`,
          });
          return;
        }
      }
    }

    // Check Name collision if no PRN was provided
    if (!cleanPrn) {
      const nameMatch = session.participants.find(
        (p) => p.displayName.toLowerCase() === cleanName.toLowerCase()
      );
      if (nameMatch) {
        nameMatch.isOnline = true;
        await session.save();
        const token = generateGuestStudentToken({
          studentId: nameMatch.studentId.toString(),
          name: nameMatch.displayName,
          prn: '',
          sessionId: session._id.toString(),
        });

        res.status(200).json({
          token,
          sessionId: session._id.toString(),
          roomCode: session.roomCode,
          studentId: nameMatch.studentId.toString(),
          displayName: nameMatch.displayName,
          prn: '',
          quizTitle: session.quizTitle,
          state: session.state,
          totalQuestions: session.totalQuestions,
          isRejoin: true,
        });
        return;
      }
    }

    // Create fresh guest student
    const studentId = new mongoose.Types.ObjectId();
    session.participants.push({
      studentId,
      displayName: cleanName,
      prn: cleanPrn,
      joinedAt: new Date(),
      isOnline: true,
      totalScore: 0,
      totalCoins: 0,
      streak: 0,
    });
    await session.save();

    const token = generateGuestStudentToken({
      studentId: studentId.toString(),
      name: cleanName,
      prn: cleanPrn,
      sessionId: session._id.toString(),
    });

    res.status(200).json({
      token,
      sessionId: session._id.toString(),
      roomCode: session.roomCode,
      studentId: studentId.toString(),
      displayName: cleanName,
      prn: cleanPrn,
      quizTitle: session.quizTitle,
      state: session.state,
      totalQuestions: session.totalQuestions,
      isRejoin: false,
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
        prn: p.prn || '',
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
      'Roll No / PRN',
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
      const safePrn = p.prn ? p.prn.replace(/"/g, '""') : '';

      const row = [
        idx + 1,
        `"${safePrn}"`,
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

export async function listSessions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { status } = req.query as { status?: string };

    const query: any = { teacherId: new mongoose.Types.ObjectId(teacherId) };

    if (status === 'active') {
      query.state = {
        $in: ['CREATED', 'WAITING', 'IN_PROGRESS', 'PAUSED'],
      };
    } else if (status === 'completed') {
      query.state = 'COMPLETED';
    }

    const sessions = await LiveSession.find(query)
      .populate('quizId', 'title subject questions')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const formattedSessions = sessions.map((s: any) => ({
      id: s._id.toString(),
      roomCode: s.roomCode,
      quizId: s.quizId?._id?.toString() || s.quizId?.toString(),
      quizTitle: s.quizTitle || s.quizId?.title || 'Untitled Quiz',
      subject: s.quizId?.subject || 'General',
      state: s.state,
      participantCount: s.participants?.length || 0,
      currentQuestionIndex: s.currentQuestionIndex >= 0 ? s.currentQuestionIndex : 0,
      totalQuestions: s.totalQuestions || s.quizId?.questions?.length || 0,
      displayToken: s.displayToken,
      createdAt: s.createdAt,
      endedAt: s.endedAt,
    }));

    res.status(200).json({ sessions: formattedSessions });
  } catch (error) {
    next(error);
  }
}
