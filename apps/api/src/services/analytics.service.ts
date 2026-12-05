import mongoose from 'mongoose';
import { LiveSession, type ILiveSession } from '../models/LiveSession.js';
import { Quiz } from '../models/Quiz.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import type {
  TeacherOverviewMetrics,
  TeacherAnalyticsCharts,
  TeacherAnalyticsResponse,
  CompletedSessionSummary,
  QuizDetailedReport,
  StudentPerformanceReport,
  StudentDashboardStats,
  StudentQuizSessionDetail,
} from '@classquiz/shared';

// Helper for CSV Formula Injection Protection
export function escapeCSVCell(value: any): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);

  // Security: Prevent CSV Formula Injection
  // If the cell begins with =, +, -, @, tab, or carriage return, prepend a single quote
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Escape quotes and wrap in quotes if needed
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return `"${str}"`;
}

export function formatKolkataDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatKolkataISO(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toISOString();
}

export interface AnalyticsFilterParams {
  dateRange?: '7d' | '30d' | '90d' | 'custom';
  startDate?: string;
  endDate?: string;
  quizId?: string;
  subject?: string;
}

export class AnalyticsService {
  /**
   * Builds the MongoDB date filter for completed live sessions
   */
  private static getDateFilter(params: AnalyticsFilterParams): Record<string, any> {
    const now = new Date();
    const filter: Record<string, any> = {};

    if (params.dateRange === '7d') {
      filter.$gte = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (params.dateRange === '30d' || !params.dateRange) {
      filter.$gte = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (params.dateRange === '90d') {
      filter.$gte = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    } else if (params.dateRange === 'custom') {
      if (params.startDate) filter.$gte = new Date(params.startDate);
      if (params.endDate) filter.$lte = new Date(params.endDate);
    }

    return Object.keys(filter).length > 0 ? { endedAt: filter } : {};
  }

  /**
   * 1. Teacher Analytics Dashboard Overview & Charts
   */
  public static async getTeacherAnalyticsOverview(
    teacherId: string,
    params: AnalyticsFilterParams = {}
  ): Promise<TeacherAnalyticsResponse> {
    const teacherObjId = new mongoose.Types.ObjectId(teacherId);

    // 1. Quizzes created by this teacher
    const totalQuizzesCreated = await Quiz.countDocuments({ creatorId: teacherObjId });

    // 2. Base query for completed sessions
    const sessionMatch: any = {
      teacherId: teacherObjId,
      state: 'COMPLETED',
      ...this.getDateFilter(params),
    };

    if (params.quizId && mongoose.Types.ObjectId.isValid(params.quizId)) {
      sessionMatch.quizId = new mongoose.Types.ObjectId(params.quizId);
    }

    // If subject filter is specified, find matching quiz IDs
    if (params.subject) {
      const subjectQuizzes = await Quiz.find({
        creatorId: teacherObjId,
        subject: { $regex: new RegExp(`^${params.subject}$`, 'i') },
      }).select('_id');
      const quizIds = subjectQuizzes.map((q) => q._id);
      sessionMatch.quizId = { $in: quizIds };
    }

    // Retrieve matching sessions
    const sessions = await LiveSession.find(sessionMatch)
      .sort({ endedAt: -1 })
      .lean();

    const sessionIds = sessions.map((s) => s._id);

    // If no completed sessions exist, return clean empty metrics without division by zero
    if (sessions.length === 0) {
      return {
        overview: {
          totalQuizzesCreated,
          totalQuizzesCompleted: 0,
          totalStudentsParticipated: 0,
          totalQuestionsAnswered: 0,
          averageQuizAccuracy: 0,
          averageStudentScore: 0,
        },
        charts: {
          quizParticipationOverTime: [],
          averageScoreByQuiz: [],
          questionWiseAccuracy: [],
          correctVsIncorrect: { correct: 0, incorrect: 0, unanswered: 0 },
          studentPerformanceDistribution: [
            { bracket: '0-20%', count: 0, percentage: 0 },
            { bracket: '21-40%', count: 0, percentage: 0 },
            { bracket: '41-60%', count: 0, percentage: 0 },
            { bracket: '61-80%', count: 0, percentage: 0 },
            { bracket: '81-100%', count: 0, percentage: 0 },
          ],
          quizCompletionTrends: [],
        },
        recentCompletedSessions: [],
      };
    }

    // Submissions query
    const submissions = await Submission.find({ sessionId: { $in: sessionIds } }).lean();

    // Calculate unique student count across sessions
    const uniqueStudentsSet = new Set<string>();
    let totalParticipantSlots = 0;
    let totalParticipantScore = 0;

    for (const session of sessions) {
      for (const p of session.participants || []) {
        uniqueStudentsSet.add(p.studentId.toString());
        totalParticipantSlots++;
        totalParticipantScore += p.totalScore || 0;
      }
    }

    const totalQuestionsAnswered = submissions.length;
    const totalCorrectSubmissions = submissions.filter((s) => s.isCorrect).length;
    const totalIncorrectSubmissions = totalQuestionsAnswered - totalCorrectSubmissions;

    const averageQuizAccuracy =
      totalQuestionsAnswered > 0
        ? Math.round((totalCorrectSubmissions / totalQuestionsAnswered) * 100)
        : 0;

    const averageStudentScore =
      totalParticipantSlots > 0
        ? Math.round(totalParticipantScore / totalParticipantSlots)
        : 0;

    // --- Chart Data Computations ---

    // 1. Quiz Participation Over Time & Completion Trends (Asia/Kolkata date string)
    const dateMap = new Map<string, { participants: number; quizzes: number }>();
    for (const s of sessions) {
      const dateKey = s.endedAt
        ? new Date(s.endedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) // YYYY-MM-DD
        : 'Unknown';

      const existing = dateMap.get(dateKey) || { participants: 0, quizzes: 0 };
      existing.participants += (s.participants || []).length;
      existing.quizzes += 1;
      dateMap.set(dateKey, existing);
    }

    const sortedDates = Array.from(dateMap.keys()).sort();
    const quizParticipationOverTime = sortedDates.map((d) => ({
      date: d,
      participants: dateMap.get(d)!.participants,
      quizzesCount: dateMap.get(d)!.quizzes,
    }));

    const quizCompletionTrends = sortedDates.map((d) => ({
      date: d,
      completedQuizzes: dateMap.get(d)!.quizzes,
    }));

    // 2. Average Score by Quiz
    const quizMap = new Map<string, { title: string; totalScore: number; count: number }>();
    for (const s of sessions) {
      const qId = s.quizId.toString();
      const existing = quizMap.get(qId) || { title: s.quizTitle, totalScore: 0, count: 0 };
      const sessionAvg =
        s.participants.length > 0
          ? s.participants.reduce((sum, p) => sum + p.totalScore, 0) / s.participants.length
          : 0;
      existing.totalScore += sessionAvg;
      existing.count += 1;
      quizMap.set(qId, existing);
    }

    const averageScoreByQuiz = Array.from(quizMap.entries()).map(([qId, data]) => ({
      quizId: qId,
      quizTitle: data.title,
      averageScore: Math.round(data.totalScore / data.count),
      participants: sessions.filter((s) => s.quizId.toString() === qId).reduce((sum, s) => sum + s.participants.length, 0),
    }));

    // 3. Question-wise Accuracy across sessions
    const questionIndexMap = new Map<number, { correct: number; total: number; totalTimeMs: number }>();
    for (const sub of submissions) {
      const qIdx = sub.questionIndex;
      const existing = questionIndexMap.get(qIdx) || { correct: 0, total: 0, totalTimeMs: 0 };
      existing.total += 1;
      if (sub.isCorrect) existing.correct += 1;
      existing.totalTimeMs += sub.responseTimeMs || 0;
      questionIndexMap.set(qIdx, existing);
    }

    const questionWiseAccuracy = Array.from(questionIndexMap.keys())
      .sort((a, b) => a - b)
      .map((qIdx) => {
        const item = questionIndexMap.get(qIdx)!;
        return {
          questionNumber: qIdx + 1,
          accuracyPercentage: item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0,
          averageTimeMs: item.total > 0 ? Math.round(item.totalTimeMs / item.total) : 0,
        };
      });

    // 4. Correct vs Incorrect vs Unanswered
    const totalExpectedAnswers = sessions.reduce(
      (sum, s) => sum + (s.participants || []).length * (s.totalQuestions || 1),
      0
    );
    const unansweredCount = Math.max(0, totalExpectedAnswers - totalQuestionsAnswered);

    const correctVsIncorrect = {
      correct: totalCorrectSubmissions,
      incorrect: totalIncorrectSubmissions,
      unanswered: unansweredCount,
    };

    // 5. Student Performance Distribution (Brackets 0-20%, 21-40%, 41-60%, 61-80%, 81-100%)
    const bracketCounts = { '0-20%': 0, '21-40%': 0, '41-60%': 0, '61-80%': 0, '81-100%': 0 };
    for (const session of sessions) {
      const totalQ = session.totalQuestions || 1;
      for (const p of session.participants || []) {
        const acc = Math.round(((p.correctAnswersCount || 0) / totalQ) * 100);
        if (acc <= 20) bracketCounts['0-20%']++;
        else if (acc <= 40) bracketCounts['21-40%']++;
        else if (acc <= 60) bracketCounts['41-60%']++;
        else if (acc <= 80) bracketCounts['61-80%']++;
        else bracketCounts['81-100%']++;
      }
    }

    const totalStudentsInBrackets = Math.max(1, totalParticipantSlots);
    const studentPerformanceDistribution = [
      {
        bracket: '0-20%',
        count: bracketCounts['0-20%'],
        percentage: Math.round((bracketCounts['0-20%'] / totalStudentsInBrackets) * 100),
      },
      {
        bracket: '21-40%',
        count: bracketCounts['21-40%'],
        percentage: Math.round((bracketCounts['21-40%'] / totalStudentsInBrackets) * 100),
      },
      {
        bracket: '41-60%',
        count: bracketCounts['41-60%'],
        percentage: Math.round((bracketCounts['41-60%'] / totalStudentsInBrackets) * 100),
      },
      {
        bracket: '61-80%',
        count: bracketCounts['61-80%'],
        percentage: Math.round((bracketCounts['61-80%'] / totalStudentsInBrackets) * 100),
      },
      {
        bracket: '81-100%',
        count: bracketCounts['81-100%'],
        percentage: Math.round((bracketCounts['81-100%'] / totalStudentsInBrackets) * 100),
      },
    ];

    // 6. Recent Completed Sessions summaries
    const recentCompletedSessions: CompletedSessionSummary[] = sessions.slice(0, 15).map((s) => {
      const partCount = (s.participants || []).length;
      const sessionScoreSum = (s.participants || []).reduce((acc, p) => acc + p.totalScore, 0);
      const avgScore = partCount > 0 ? Math.round(sessionScoreSum / partCount) : 0;

      const sessionSubs = submissions.filter((sub) => sub.sessionId.toString() === s._id.toString());
      const sessionCorrect = sessionSubs.filter((sub) => sub.isCorrect).length;
      const avgAcc =
        sessionSubs.length > 0 ? Math.round((sessionCorrect / sessionSubs.length) * 100) : 0;

      return {
        sessionId: s._id.toString(),
        roomCode: s.roomCode,
        quizId: s.quizId.toString(),
        quizTitle: s.quizTitle,
        subject: '',
        startedAt: s.startedAt ? s.startedAt.toISOString() : undefined,
        endedAt: s.endedAt ? s.endedAt.toISOString() : new Date().toISOString(),
        totalParticipants: partCount,
        totalQuestions: s.totalQuestions,
        averageScore: avgScore,
        averageAccuracy: avgAcc,
      };
    });

    return {
      overview: {
        totalQuizzesCreated,
        totalQuizzesCompleted: sessions.length,
        totalStudentsParticipated: uniqueStudentsSet.size,
        totalQuestionsAnswered,
        averageQuizAccuracy,
        averageStudentScore,
      },
      charts: {
        quizParticipationOverTime,
        averageScoreByQuiz,
        questionWiseAccuracy,
        correctVsIncorrect,
        studentPerformanceDistribution,
        quizCompletionTrends,
      },
      recentCompletedSessions,
    };
  }

  /**
   * 2. Detailed Quiz Performance Report for Teacher
   */
  public static async getQuizPerformanceReport(
    teacherId: string,
    sessionId: string
  ): Promise<QuizDetailedReport> {
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      throw new Error('INVALID_SESSION_ID');
    }

    const session = await LiveSession.findOne({
      _id: sessionId,
      teacherId,
    }).lean();

    if (!session) {
      throw new Error('SESSION_NOT_FOUND');
    }

    const quiz = await Quiz.findById(session.quizId).lean();
    const submissions = await Submission.find({ sessionId }).lean();

    const participants = session.participants || [];
    const totalParticipants = participants.length;
    const totalQuestions = session.totalQuestions || quiz?.questions?.length || 1;

    // Participant rankings sorted by score desc, correct answers desc, total time asc, name asc
    const sorted = [...participants].sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if ((b.correctAnswersCount || 0) !== (a.correctAnswersCount || 0)) {
        return (b.correctAnswersCount || 0) - (a.correctAnswersCount || 0);
      }
      if ((a.totalResponseTimeMs || 0) !== (b.totalResponseTimeMs || 0)) {
        return (a.totalResponseTimeMs || 0) - (b.totalResponseTimeMs || 0);
      }
      return a.displayName.localeCompare(b.displayName);
    });

    const highestScore = sorted.length > 0 ? sorted[0].totalScore : 0;
    const lowestScore = sorted.length > 0 ? sorted[sorted.length - 1].totalScore : 0;
    const totalScoreSum = sorted.reduce((sum, p) => sum + p.totalScore, 0);
    const averageScore = sorted.length > 0 ? Math.round(totalScoreSum / sorted.length) : 0;

    const totalTimeSum = sorted.reduce((sum, p) => sum + (p.totalResponseTimeMs || 0), 0);
    const averageResponseTimeMs =
      submissions.length > 0
        ? Math.round(submissions.reduce((sum, s) => sum + s.responseTimeMs, 0) / submissions.length)
        : sorted.length > 0 && totalQuestions > 0
        ? Math.round(totalTimeSum / (sorted.length * totalQuestions))
        : 0;

    const totalCorrect = submissions.filter((s) => s.isCorrect).length;
    const averageAccuracy =
      submissions.length > 0 ? Math.round((totalCorrect / submissions.length) * 100) : 0;

    const rankings = sorted.map((p, idx) => {
      const correctCount = p.correctAnswersCount || 0;
      const acc = Math.round((correctCount / totalQuestions) * 100);
      const avgTime = p.totalResponseTimeMs
        ? Math.round(p.totalResponseTimeMs / totalQuestions)
        : 0;

      return {
        rank: idx + 1,
        studentId: p.studentId.toString(),
        displayName: p.displayName,
        prn: p.prn || '',
        totalPoints: p.totalScore,
        totalCoins: p.totalCoins,
        correctCount,
        accuracyPercentage: acc,
        averageResponseTimeMs: avgTime,
      };
    });

    // Question Analysis with Easiest/Hardest Identification
    let easiestIdx: number | undefined;
    let hardestIdx: number | undefined;
    let maxAccuracy = -1;
    let minAccuracy = 101;

    const questionsAnalysis = (quiz?.questions || []).map((q, idx) => {
      const qSubs = submissions.filter((s) => s.questionIndex === idx);
      const correctCount = qSubs.filter((s) => s.isCorrect).length;
      const incorrectCount = qSubs.length - correctCount;
      const noAnswerCount = Math.max(0, totalParticipants - qSubs.length);

      const acc = qSubs.length > 0 ? Math.round((correctCount / qSubs.length) * 100) : 0;
      const avgTime =
        qSubs.length > 0
          ? Math.round(qSubs.reduce((sum, s) => sum + s.responseTimeMs, 0) / qSubs.length)
          : 0;

      const correctOption = q.options.find((o) => o.id === q.correctOptionId);

      // Track easiest and hardest
      if (qSubs.length > 0) {
        if (acc > maxAccuracy) {
          maxAccuracy = acc;
          easiestIdx = idx;
        }
        if (acc < minAccuracy) {
          minAccuracy = acc;
          hardestIdx = idx;
        }
      }

      return {
        questionIndex: idx,
        questionNumber: idx + 1,
        questionText: q.text,
        correctAnswerText: correctOption?.text || '',
        submissionsCount: qSubs.length,
        correctCount,
        incorrectCount,
        noAnswerCount,
        accuracyPercentage: acc,
        averageResponseTimeMs: avgTime,
      };
    });

    // Tag easiest and hardest questions
    const taggedQuestions = questionsAnalysis.map((q) => ({
      ...q,
      isEasiest: easiestIdx !== undefined && q.questionIndex === easiestIdx,
      isHardest: hardestIdx !== undefined && q.questionIndex === hardestIdx,
    }));

    return {
      session: {
        sessionId: session._id.toString(),
        roomCode: session.roomCode,
        quizId: session.quizId.toString(),
        quizTitle: session.quizTitle,
        subject: quiz?.subject || '',
        startedAt: session.startedAt ? session.startedAt.toISOString() : undefined,
        endedAt: session.endedAt ? session.endedAt.toISOString() : new Date().toISOString(),
        totalParticipants,
        totalQuestions,
        averageScore,
        highestScore,
        lowestScore,
        averageAccuracy,
        averageResponseTimeMs,
      },
      questions: taggedQuestions,
      easiestQuestionIndex: easiestIdx,
      hardestQuestionIndex: hardestIdx,
      rankings,
    };
  }

  /**
   * 3. Individual Student Performance for Teacher (with teacher authorization check)
   */
  public static async getStudentPerformanceForTeacher(
    teacherId: string,
    studentId: string
  ): Promise<StudentPerformanceReport> {
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      throw new Error('STUDENT_NOT_FOUND');
    }

    const teacherObjId = new mongoose.Types.ObjectId(teacherId);
    const studentObjId = new mongoose.Types.ObjectId(studentId);

    const [student, allTeacherSessions] = await Promise.all([
      User.findById(studentObjId).lean(),
      LiveSession.find({
        teacherId: teacherObjId,
        'participants.studentId': studentObjId,
      })
        .sort({ endedAt: -1, createdAt: -1 })
        .lean(),
    ]);

    if (allTeacherSessions.length === 0) {
      if (!student) {
        throw new Error('STUDENT_NOT_FOUND');
      }
      throw new Error('STUDENT_NOT_AUTHORIZED_FOR_TEACHER');
    }

    const sessions = allTeacherSessions.filter((s) => s.state === 'COMPLETED');

    // Derive participant metadata cleanly even for Fast Join guest students (not in User collection)
    let fallbackName = 'Student';
    let fallbackPrn = '';
    for (const s of allTeacherSessions) {
      const part = (s.participants || []).find((p) => p.studentId.toString() === studentId);
      if (part) {
        if (part.displayName) fallbackName = part.displayName;
        if (part.prn) {
          fallbackPrn = part.prn;
          break;
        }
      }
    }

    const displayName = student?.name || fallbackName;
    const emailOrPrn = student?.email || (fallbackPrn ? `PRN: ${fallbackPrn}` : 'Fast Join Participant');

    const sessionIds = sessions.map((s) => s._id);
    const submissions =
      sessionIds.length > 0
        ? await Submission.find({
            sessionId: { $in: sessionIds },
            studentId: studentObjId,
          }).lean()
        : [];

    let totalPoints = 0;
    let totalCoins = 0;
    let correctAnswers = 0;
    let totalTimeMs = 0;
    let totalExpectedQuestions = 0;

    const quizHistory = sessions.map((s) => {
      const p = s.participants.find((part) => part.studentId.toString() === studentId);
      const score = p ? p.totalScore : 0;
      const coins = p ? p.totalCoins : 0;
      const correct = p ? p.correctAnswersCount || 0 : 0;
      const totalQ = s.totalQuestions || 1;
      const acc = Math.round((correct / totalQ) * 100);

      totalPoints += score;
      totalCoins += coins;
      correctAnswers += correct;
      totalTimeMs += p ? p.totalResponseTimeMs || 0 : 0;
      totalExpectedQuestions += totalQ;

      // Find rank in session
      const sortedParticipants = [...(s.participants || [])].sort((a, b) => b.totalScore - a.totalScore);
      const rankIdx = sortedParticipants.findIndex((part) => part.studentId.toString() === studentId);

      return {
        sessionId: s._id.toString(),
        quizTitle: s.quizTitle,
        date: s.endedAt ? s.endedAt.toISOString() : new Date().toISOString(),
        score,
        coins,
        accuracyPercentage: acc,
        rank: rankIdx >= 0 ? rankIdx + 1 : sortedParticipants.length,
        totalParticipants: s.participants.length,
      };
    });

    const totalQuizzes = sessions.length;
    const averageScore = totalQuizzes > 0 ? Math.round(totalPoints / totalQuizzes) : 0;
    const accuracyPercentage =
      totalExpectedQuestions > 0 ? Math.round((correctAnswers / totalExpectedQuestions) * 100) : 0;
    const incorrectAnswers = Math.max(0, submissions.length - correctAnswers);
    const skippedQuestions = Math.max(0, totalExpectedQuestions - submissions.length);
    const averageResponseTimeMs =
      submissions.length > 0
        ? Math.round(submissions.reduce((sum, s) => sum + s.responseTimeMs, 0) / submissions.length)
        : 0;

    return {
      studentId,
      displayName,
      email: emailOrPrn,
      totalQuizzes,
      totalPoints,
      totalCoins,
      averageScore,
      accuracyPercentage,
      correctAnswers,
      incorrectAnswers,
      skippedQuestions,
      averageResponseTimeMs,
      quizHistory,
    };
  }

  /**
   * 4. Student Personal Dashboard
   */
  public static async getStudentDashboardStats(studentId: string): Promise<StudentDashboardStats> {
    const studentObjId = new mongoose.Types.ObjectId(studentId);

    const sessions = await LiveSession.find({
      'participants.studentId': studentObjId,
      state: 'COMPLETED',
    })
      .sort({ endedAt: -1 })
      .lean();

    if (sessions.length === 0) {
      return {
        totalQuizzes: 0,
        totalPoints: 0,
        totalCoins: 0,
        averageAccuracy: 0,
        bestScore: 0,
        bestRank: 0,
        recentQuizzes: [],
        performanceTrends: [],
      };
    }

    let totalPoints = 0;
    let totalCoins = 0;
    let totalCorrect = 0;
    let totalQuestionsAll = 0;
    let bestScore = 0;
    let bestRank = 999999;

    const recentQuizzes = sessions.slice(0, 10).map((s) => {
      const p = s.participants.find((part) => part.studentId.toString() === studentId);
      const points = p ? p.totalScore : 0;
      const coins = p ? p.totalCoins : 0;
      const correct = p ? p.correctAnswersCount || 0 : 0;
      const totalQ = s.totalQuestions || 1;
      const accuracyPercentage = Math.round((correct / totalQ) * 100);

      const sortedParticipants = [...(s.participants || [])].sort((a, b) => b.totalScore - a.totalScore);
      const rankIdx = sortedParticipants.findIndex((part) => part.studentId.toString() === studentId);
      const rank = rankIdx >= 0 ? rankIdx + 1 : sortedParticipants.length;

      totalPoints += points;
      totalCoins += coins;
      totalCorrect += correct;
      totalQuestionsAll += totalQ;

      if (points > bestScore) bestScore = points;
      if (rank < bestRank) bestRank = rank;

      return {
        sessionId: s._id.toString(),
        roomCode: s.roomCode,
        quizTitle: s.quizTitle,
        endedAt: s.endedAt ? s.endedAt.toISOString() : new Date().toISOString(),
        rank,
        totalParticipants: s.participants.length,
        points,
        coins,
        accuracyPercentage,
      };
    });

    // Include all sessions in total sums if more than 10
    if (sessions.length > 10) {
      for (const s of sessions.slice(10)) {
        const p = s.participants.find((part) => part.studentId.toString() === studentId);
        if (p) {
          totalPoints += p.totalScore;
          totalCoins += p.totalCoins;
          totalCorrect += p.correctAnswersCount || 0;
          if (p.totalScore > bestScore) bestScore = p.totalScore;
        }
        totalQuestionsAll += s.totalQuestions || 1;
      }
    }

    const averageAccuracy =
      totalQuestionsAll > 0 ? Math.round((totalCorrect / totalQuestionsAll) * 100) : 0;

    const performanceTrends = [...recentQuizzes]
      .reverse()
      .map((q) => ({
        date: q.endedAt,
        accuracyPercentage: q.accuracyPercentage,
        score: q.points,
      }));

    return {
      totalQuizzes: sessions.length,
      totalPoints,
      totalCoins,
      averageAccuracy,
      bestScore,
      bestRank: bestRank === 999999 ? 1 : bestRank,
      recentQuizzes,
      performanceTrends,
    };
  }

  /**
   * 5. Paginated Student Quiz History
   */
  public static async getStudentQuizHistory(
    studentId: string,
    query: {
      page?: number;
      limit?: number;
      search?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    }
  ) {
    const studentObjId = new mongoose.Types.ObjectId(studentId);
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const filter: any = {
      'participants.studentId': studentObjId,
      state: 'COMPLETED',
    };

    if (query.search) {
      filter.quizTitle = { $regex: query.search, $options: 'i' };
    }

    const totalSessions = await LiveSession.countDocuments(filter);
    const sessions = await LiveSession.find(filter)
      .sort({ endedAt: query.sortOrder === 'asc' ? 1 : -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const items = sessions.map((s) => {
      const p = s.participants.find((part) => part.studentId.toString() === studentId);
      const points = p ? p.totalScore : 0;
      const coins = p ? p.totalCoins : 0;
      const correct = p ? p.correctAnswersCount || 0 : 0;
      const totalQ = s.totalQuestions || 1;
      const accuracyPercentage = Math.round((correct / totalQ) * 100);

      const sorted = [...(s.participants || [])].sort((a, b) => b.totalScore - a.totalScore);
      const rankIdx = sorted.findIndex((part) => part.studentId.toString() === studentId);
      const rank = rankIdx >= 0 ? rankIdx + 1 : sorted.length;

      return {
        sessionId: s._id.toString(),
        roomCode: s.roomCode,
        quizTitle: s.quizTitle,
        endedAt: s.endedAt ? s.endedAt.toISOString() : new Date().toISOString(),
        rank,
        totalParticipants: s.participants.length,
        points,
        coins,
        accuracyPercentage,
        correctAnswers: correct,
        totalQuestions: totalQ,
      };
    });

    return {
      items,
      pagination: {
        page,
        limit,
        total: totalSessions,
        totalPages: Math.ceil(totalSessions / limit),
      },
    };
  }

  /**
   * 6. Student Question-Wise Review for a Completed Session
   */
  public static async getStudentQuizSessionDetail(
    studentId: string,
    sessionId: string
  ): Promise<StudentQuizSessionDetail> {
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      throw new Error('INVALID_SESSION_ID');
    }

    const studentObjId = new mongoose.Types.ObjectId(studentId);
    const session = await LiveSession.findOne({
      _id: sessionId,
      'participants.studentId': studentObjId,
      state: 'COMPLETED',
    }).lean();

    if (!session) {
      throw new Error('SESSION_NOT_FOUND_OR_UNAUTHORIZED');
    }

    const quiz = await Quiz.findById(session.quizId).lean();
    const submissions = await Submission.find({
      sessionId,
      studentId: studentObjId,
    }).lean();

    const participant = session.participants.find((p) => p.studentId.toString() === studentId);
    const sorted = [...(session.participants || [])].sort((a, b) => b.totalScore - a.totalScore);
    const rank = sorted.findIndex((p) => p.studentId.toString() === studentId) + 1;

    const questions = (quiz?.questions || []).map((q, idx) => {
      const sub = submissions.find((s) => s.questionIndex === idx);
      const correctOption = q.options.find((o) => o.id === q.correctOptionId);
      const correctColor =
        session.colorMapping?.find((m) => m.optionId === q.correctOptionId)?.color || 'RED';

      const submittedOption = sub
        ? q.options.find((o) => o.id === sub.submittedOptionId)
        : undefined;

      return {
        questionIndex: idx,
        questionNumber: idx + 1,
        questionText: q.text,
        submittedColor: sub?.submittedColor,
        submittedText: submittedOption?.text,
        correctColor,
        correctText: correctOption?.text || '',
        isCorrect: sub?.isCorrect ?? false,
        pointsEarned: sub?.totalPoints ?? 0,
        speedBonus: sub?.speedBonus ?? 0,
        responseTimeMs: sub?.responseTimeMs ?? 0,
      };
    });

    const correctCount = participant?.correctAnswersCount || 0;
    const totalQ = session.totalQuestions || 1;
    const accuracyPercentage = Math.round((correctCount / totalQ) * 100);

    return {
      sessionId: session._id.toString(),
      roomCode: session.roomCode,
      quizTitle: session.quizTitle,
      subject: quiz?.subject,
      endedAt: session.endedAt ? session.endedAt.toISOString() : new Date().toISOString(),
      rank,
      totalParticipants: session.participants.length,
      totalPoints: participant?.totalScore || 0,
      totalCoins: participant?.totalCoins || 0,
      accuracyPercentage,
      questions,
    };
  }

  /**
   * 7. CSV Export Generator
   * Types:
   * A. 'summary': Quiz Summary (Student Name, Total Points, Correct, Incorrect, Skipped, Accuracy, Final Rank)
   * B. 'questions': Question Analysis (Question Number, Question Text, Correct Answer, Submissions, Correct, Incorrect, No Answers, Accuracy %, Avg Time)
   * C. 'student': Individual Student Report (Quiz Title, Date, Score, Accuracy %, Rank)
   */
  public static async generateCSVReport(
    teacherId: string,
    type: 'summary' | 'questions' | 'student',
    targetId: string // sessionId or studentId
  ): Promise<{ filename: string; content: string }> {
    if (type === 'summary') {
      let effectiveSessionId = targetId;

      // Handle 'overview' or 'latest' quick export from the main dashboard
      if (targetId === 'overview' || targetId === 'latest') {
        const latestSession = await LiveSession.findOne({ teacherId }).sort({ createdAt: -1 });
        if (!latestSession) {
          // Fallback: If no sessions have been conducted yet, generate a classroom roster / overview CSV
          const students = await User.find({ role: 'student' }).sort({ coins: -1 }).limit(100);
          const headers = [
            'Student ID',
            'Student Name',
            'Email',
            'Coins Earned',
            'Total Score Estimate',
            'Account Role',
          ];
          const rows: string[] = [headers.map(escapeCSVCell).join(',')];

          for (const s of students) {
            rows.push(
              [
                s._id.toString(),
                s.name,
                s.email,
                s.coins || 0,
                (s.coins || 0) * 10,
                s.role,
              ].map(escapeCSVCell).join(',')
            );
          }

          const filename = `classquiz_classroom_roster_${new Date().toISOString().slice(0, 10)}.csv`;
          return { filename, content: rows.join('\r\n') };
        }
        effectiveSessionId = latestSession._id.toString();
      }

      const report = await this.getQuizPerformanceReport(teacherId, effectiveSessionId);
      const headers = [
        'Final Rank',
        'Roll No / PRN',
        'Student Name',
        'Total Points',
        'Coins Earned',
        'Correct Answers',
        'Incorrect Answers',
        'Skipped Questions',
        'Accuracy %',
        'Average Response Time (ms)',
      ];

      const rows: string[] = [headers.map(escapeCSVCell).join(',')];

      for (const r of report.rankings) {
        const totalQ = report.session.totalQuestions;
        const incorrect = Math.max(0, totalQ - r.correctCount); // approximate or from detailed sub
        const row = [
          r.rank,
          r.prn || 'N/A',
          r.displayName,
          r.totalPoints,
          r.totalCoins,
          r.correctCount,
          incorrect,
          0,
          `${r.accuracyPercentage}%`,
          r.averageResponseTimeMs,
        ];
        rows.push(row.map(escapeCSVCell).join(','));
      }

      const filename = `classquiz_quiz_${report.session.roomCode}_summary.csv`;
      return { filename, content: rows.join('\r\n') };
    }

    if (type === 'questions') {
      const report = await this.getQuizPerformanceReport(teacherId, targetId);
      const headers = [
        'Question Number',
        'Question Text',
        'Correct Answer',
        'Total Submissions',
        'Correct Responses',
        'Incorrect Responses',
        'No Answers',
        'Accuracy %',
        'Average Response Time (ms)',
        'Easiest/Hardest',
      ];

      const rows: string[] = [headers.map(escapeCSVCell).join(',')];

      for (const q of report.questions) {
        let tag = 'Normal';
        if (q.isEasiest) tag = 'EASIEST';
        if (q.isHardest) tag = 'HARDEST';

        const row = [
          q.questionNumber,
          q.questionText,
          q.correctAnswerText,
          q.submissionsCount,
          q.correctCount,
          q.incorrectCount,
          q.noAnswerCount,
          `${q.accuracyPercentage}%`,
          q.averageResponseTimeMs,
          tag,
        ];
        rows.push(row.map(escapeCSVCell).join(','));
      }

      const filename = `classquiz_quiz_${report.session.roomCode}_questions.csv`;
      return { filename, content: rows.join('\r\n') };
    }

    if (type === 'student') {
      const report = await this.getStudentPerformanceForTeacher(teacherId, targetId);
      const headers = [
        'Quiz Title',
        'Date (Asia/Kolkata)',
        'Score',
        'Coins Earned',
        'Accuracy %',
        'Rank',
        'Total Participants',
      ];

      const rows: string[] = [
        [
          `Student Performance Report: ${report.displayName}`,
          `Total Quizzes: ${report.totalQuizzes}`,
          `Total Points: ${report.totalPoints}`,
          `Accuracy: ${report.accuracyPercentage}%`,
        ]
          .map(escapeCSVCell)
          .join(','),
        headers.map(escapeCSVCell).join(','),
      ];

      for (const h of report.quizHistory) {
        const row = [
          h.quizTitle,
          formatKolkataDate(h.date),
          h.score,
          h.coins,
          `${h.accuracyPercentage}%`,
          `${h.rank} / ${h.totalParticipants}`,
          h.totalParticipants,
        ];
        rows.push(row.map(escapeCSVCell).join(','));
      }

      const safeStudentName = report.displayName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const filename = `classquiz_student_${safeStudentName}_report.csv`;
      return { filename, content: rows.join('\r\n') };
    }

    throw new Error('INVALID_EXPORT_TYPE');
  }

  /**
   * 8. Teacher Dashboard Complete Live Data (for Reference Screenshot UI)
   */
  public static async getTeacherDashboardData(
    teacherId: string,
    range: '7d' | '30d' | '90d' = '7d'
  ) {
    const teacherObjId = new mongoose.Types.ObjectId(teacherId);
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // 1. Total Quizzes & Delta
    const totalQuizzes = await Quiz.countDocuments({ creatorId: teacherObjId });
    const totalQuizzesDelta = await Quiz.countDocuments({
      creatorId: teacherObjId,
      createdAt: { $gte: sevenDaysAgo },
    });

    // 2. Sessions & Delta
    const sessions = await LiveSession.find({ teacherId: teacherObjId }).lean();
    const liveSessions = sessions.length;
    const liveSessionsDelta = sessions.filter(
      (s) => new Date(s.createdAt) >= sevenDaysAgo
    ).length;

    const sessionIds = sessions.map((s) => s._id);
    const allSubmissions =
      sessionIds.length > 0
        ? await Submission.find({ sessionId: { $in: sessionIds } }).lean()
        : [];

    // 3. Students & Total Points across teacher's sessions
    const uniqueStudentsSet = new Set<string>();
    const recentStudentsSet = new Set<string>();
    let totalPoints = 0;
    let recentPoints = 0;

    for (const session of sessions) {
      for (const p of session.participants || []) {
        uniqueStudentsSet.add(p.studentId.toString());
        totalPoints += p.totalScore || 0;
        if (p.joinedAt && new Date(p.joinedAt) >= sevenDaysAgo) {
          recentStudentsSet.add(p.studentId.toString());
          recentPoints += p.totalScore || 0;
        }
      }
    }

    const totalStudents = uniqueStudentsSet.size;
    const totalStudentsDelta = recentStudentsSet.size;

    const formatTimeAgo = (d: Date): string => {
      const diffMin = Math.max(1, Math.round((now.getTime() - d.getTime()) / 60000));
      if (diffMin < 60) return `${diffMin} min ago`;
      const diffHours = Math.round(diffMin / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.round(diffHours / 24);
      return `${diffDays}d ago`;
    };

    // 4. Real Recent Activities computed strictly from MongoDB
    const recentActivity: Array<{
      id: string;
      type: string;
      title: string;
      description: string;
      timeAgo: string;
      badgeText: string;
      badgeColor: 'emerald' | 'blue' | 'purple' | 'orange';
      timestamp: string;
    }> = [];

    const recentCompletedSessions = sessions
      .filter((s) => s.state === 'COMPLETED')
      .sort(
        (a, b) =>
          new Date(b.endedAt || b.updatedAt).getTime() -
          new Date(a.endedAt || a.updatedAt).getTime()
      )
      .slice(0, 3);

    for (const s of recentCompletedSessions) {
      const ended = s.endedAt ? new Date(s.endedAt) : new Date(s.updatedAt);
      const sessSubs = allSubmissions.filter(
        (sub) => sub.sessionId.toString() === s._id.toString()
      );
      const sessCorrect = sessSubs.filter((sub) => sub.isCorrect).length;
      const accuracyPct =
        sessSubs.length > 0 ? Math.round((sessCorrect / sessSubs.length) * 100) : 0;

      recentActivity.push({
        id: `sess_${s._id}`,
        type: 'quiz_completed',
        title: 'Quiz completed',
        description: `Quiz completed: ${s.quizTitle || 'Classroom Quiz'}`,
        timeAgo: formatTimeAgo(ended),
        badgeText: `${accuracyPct}%`,
        badgeColor: 'emerald',
        timestamp: ended.toISOString(),
      });
    }

    const activeRooms = sessions
      .filter((s) => ['CREATED', 'WAITING', 'IN_PROGRESS', 'PAUSED'].includes(s.state))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 2);

    for (const s of activeRooms) {
      const created = new Date(s.createdAt);
      recentActivity.push({
        id: `active_${s._id}`,
        type: 'student_joined',
        title: 'Live classroom room',
        description: `Room ${s.roomCode}: ${s.quizTitle}`,
        timeAgo: formatTimeAgo(created),
        badgeText: `${(s.participants || []).length} joined`,
        badgeColor: 'blue',
        timestamp: created.toISOString(),
      });
    }

    const recentQuizzes = await Quiz.find({ creatorId: teacherObjId })
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();

    for (const q of recentQuizzes) {
      const created = new Date(q.createdAt);
      recentActivity.push({
        id: `quiz_${q._id}`,
        type: 'quiz_created',
        title: 'Quiz created',
        description: `Quiz created: ${q.title}`,
        timeAgo: formatTimeAgo(created),
        badgeText: `${q.questions?.length || 0} Qs`,
        badgeColor: 'purple',
        timestamp: created.toISOString(),
      });
    }

    recentActivity.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    const topActivities = recentActivity.slice(0, 5);

    // 5. Real Submission Accuracy Time-Series (7d, 30d, 90d)
    const bucketCount = range === '7d' ? 7 : range === '30d' ? 6 : 6;
    const daysPerBucket = range === '7d' ? 1 : range === '30d' ? 5 : 15;
    const totalDays = bucketCount * daysPerBucket;

    const weeklyPerformance: Array<{
      day: string;
      label: string;
      accuracy: number;
      submissions: number;
      date: string;
    }> = [];

    for (let i = 0; i < bucketCount; i++) {
      const daysBackEnd = (bucketCount - 1 - i) * daysPerBucket;
      const daysBackStart = daysBackEnd + daysPerBucket;

      const endDate = new Date(now.getTime() - daysBackEnd * 24 * 60 * 60 * 1000);
      const startDate = new Date(now.getTime() - daysBackStart * 24 * 60 * 60 * 1000);

      // Include submissions in [startDate, endDate]
      const bucketSubs = allSubmissions.filter((sub) => {
        const subTime = new Date(sub.submittedAt || sub.createdAt).getTime();
        return subTime > startDate.getTime() && subTime <= endDate.getTime();
      });

      const correctInBucket = bucketSubs.filter((sub) => sub.isCorrect).length;
      const accuracy =
        bucketSubs.length > 0 ? Math.round((correctInBucket / bucketSubs.length) * 100) : 0;

      const label =
        range === '7d'
          ? endDate.toLocaleDateString('en-US', {
              weekday: 'short',
              timeZone: 'Asia/Kolkata',
            })
          : endDate.toLocaleDateString('en-IN', {
              month: 'short',
              day: 'numeric',
              timeZone: 'Asia/Kolkata',
            });

      weeklyPerformance.push({
        day: label,
        label,
        accuracy,
        submissions: bucketSubs.length,
        date: endDate.toISOString().split('T')[0],
      });
    }

    // 6. Top Performers across teacher's sessions
    const studentAggregates: Record<
      string,
      { studentId: string; name: string; prn: string; points: number }
    > = {};
    for (const session of sessions) {
      for (const p of session.participants || []) {
        const sid = p.studentId.toString();
        if (!studentAggregates[sid]) {
          studentAggregates[sid] = {
            studentId: sid,
            name: p.displayName || 'Student',
            prn: p.prn || '',
            points: 0,
          };
        }
        if (p.prn && !studentAggregates[sid].prn) {
          studentAggregates[sid].prn = p.prn;
        }
        studentAggregates[sid].points += p.totalScore || 0;
      }
    }

    const sortedStudents = Object.values(studentAggregates).sort((a, b) => b.points - a.points);
    const topStudentsList = sortedStudents.slice(0, 3);
    const maxPoints =
      topStudentsList.length > 0 && topStudentsList[0].points > 0 ? topStudentsList[0].points : 1000;

    const topPerformers = topStudentsList.map((s, idx) => ({
      rank: idx + 1,
      studentId: s.studentId,
      name: s.name,
      prn: s.prn,
      points: s.points,
      progressPercent: Math.min(100, Math.round((s.points / maxPoints) * 100)),
      rankDelta: 0,
    }));

    return {
      stats: {
        totalQuizzes,
        totalQuizzesDelta: totalQuizzesDelta || 0,
        totalStudents,
        totalStudentsDelta: totalStudentsDelta || 0,
        liveSessions,
        liveSessionsDelta: liveSessionsDelta || 0,
        totalPoints,
        totalPointsDelta: recentPoints || 0,
      },
      recentActivity: topActivities,
      weeklyPerformance,
      topPerformers,
      rangeDays: totalDays,
    };
  }

  /**
   * 9. Teacher Student Directory
   */
  public static async getTeacherStudentsDirectory(
    teacherId: string,
    params: { search?: string; sortBy?: 'points' | 'quizzes' | 'name'; sortOrder?: 'asc' | 'desc' } = {}
  ) {
    const teacherObjId = new mongoose.Types.ObjectId(teacherId);
    const sessions = await LiveSession.find({ teacherId: teacherObjId }).lean();

    const studentMap: Record<
      string,
      {
        studentId: string;
        name: string;
        prn: string;
        totalPoints: number;
        totalCoins: number;
        quizzesAttended: number;
        lastActive: string;
      }
    > = {};

    for (const s of sessions) {
      for (const p of s.participants || []) {
        const sid = p.studentId.toString();
        if (!studentMap[sid]) {
          studentMap[sid] = {
            studentId: sid,
            name: p.displayName || 'Student',
            prn: p.prn || '',
            totalPoints: 0,
            totalCoins: 0,
            quizzesAttended: 0,
            lastActive: p.joinedAt ? new Date(p.joinedAt).toISOString() : new Date(s.createdAt).toISOString(),
          };
        }
        if (p.prn && !studentMap[sid].prn) {
          studentMap[sid].prn = p.prn;
        }
        studentMap[sid].totalPoints += p.totalScore || 0;
        studentMap[sid].quizzesAttended += 1;
        if (p.joinedAt && new Date(p.joinedAt) > new Date(studentMap[sid].lastActive)) {
          studentMap[sid].lastActive = new Date(p.joinedAt).toISOString();
        }
      }
    }

    let list = Object.values(studentMap);

    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter((s) => s.name.toLowerCase().includes(q) || s.prn.toLowerCase().includes(q));
    }

    const sortOrder = params.sortOrder === 'asc' ? 1 : -1;
    if (params.sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name) * sortOrder);
    } else if (params.sortBy === 'quizzes') {
      list.sort((a, b) => (a.quizzesAttended - b.quizzesAttended) * sortOrder);
    } else {
      list.sort((a, b) => (a.totalPoints - b.totalPoints) * sortOrder);
    }

    return { students: list, total: list.length };
  }
}
