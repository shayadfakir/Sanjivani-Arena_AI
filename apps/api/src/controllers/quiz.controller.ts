import type { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Quiz } from '../models/Quiz.js';
import { LiveSession } from '../models/LiveSession.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { CreateQuizInput, UpdateQuizInput, ScheduleQuizInput } from '@classquiz/shared';

export async function listQuizzes(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const {
      search,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '10',
    } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit as string, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const filter: Record<string, any> = {
      creatorId: new mongoose.Types.ObjectId(teacherId),
    };

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (search && typeof search === 'string' && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: searchRegex },
        { subject: searchRegex },
        { description: searchRegex },
      ];
    }

    const sortField = typeof sortBy === 'string' ? sortBy : 'createdAt';
    const sortDirection = sortOrder === 'asc' ? 1 : -1;

    const [total, quizzes] = await Promise.all([
      Quiz.countDocuments(filter),
      Quiz.find(filter)
        .sort({ [sortField]: sortDirection })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    const formatted = quizzes.map((q) => ({
      id: q._id.toString(),
      title: q.title,
      description: q.description,
      subject: q.subject,
      instructions: q.instructions,
      creatorId: q.creatorId.toString(),
      status: q.status,
      questionCount: q.questions?.length || 0,
      totalDurationSeconds: q.totalDurationSeconds || 0,
      settings: q.settings,
      scheduledAt: q.scheduledAt ? q.scheduledAt.toISOString() : null,
      scheduledTimezone: q.scheduledTimezone,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
    }));

    res.status(200).json({
      quizzes: formatted,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function createQuiz(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const body = req.body as CreateQuizInput;

    const questionsWithIds = (body.questions || []).map((q, idx) => ({
      ...q,
      id: q.id || new mongoose.Types.ObjectId().toString(),
      order: q.order !== undefined ? q.order : idx,
    }));

    const quiz = await Quiz.create({
      ...body,
      questions: questionsWithIds,
      creatorId: new mongoose.Types.ObjectId(teacherId),
      totalQuestions: questionsWithIds.length,
      totalDurationSeconds: questionsWithIds.reduce(
        (acc, q) => acc + (q.durationSeconds || 30),
        0
      ),
    });

    res.status(201).json({
      quiz: {
        id: quiz._id.toString(),
        title: quiz.title,
        description: quiz.description,
        subject: quiz.subject,
        instructions: quiz.instructions,
        coverImageUrl: quiz.coverImageUrl,
        creatorId: quiz.creatorId.toString(),
        status: quiz.status,
        questions: quiz.questions,
        totalQuestions: quiz.totalQuestions,
        totalDurationSeconds: quiz.totalDurationSeconds,
        settings: quiz.settings,
        scheduledAt: quiz.scheduledAt ? quiz.scheduledAt.toISOString() : null,
        scheduledTimezone: quiz.scheduledTimezone,
        createdAt: quiz.createdAt.toISOString(),
        updatedAt: quiz.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getQuiz(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const quiz = await Quiz.findOne({
      _id: id,
      creatorId: teacherId,
    });

    if (!quiz) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    res.status(200).json({
      quiz: {
        id: quiz._id.toString(),
        title: quiz.title,
        description: quiz.description,
        subject: quiz.subject,
        instructions: quiz.instructions,
        coverImageUrl: quiz.coverImageUrl,
        creatorId: quiz.creatorId.toString(),
        status: quiz.status,
        questions: quiz.questions,
        totalQuestions: quiz.totalQuestions,
        totalDurationSeconds: quiz.totalDurationSeconds,
        settings: quiz.settings,
        scheduledAt: quiz.scheduledAt ? quiz.scheduledAt.toISOString() : null,
        scheduledTimezone: quiz.scheduledTimezone,
        createdAt: quiz.createdAt.toISOString(),
        updatedAt: quiz.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateQuiz(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;
    const body = req.body as UpdateQuizInput;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const quiz = await Quiz.findOne({
      _id: id,
      creatorId: teacherId,
    });

    if (!quiz) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    // Apply updates
    if (body.title !== undefined) quiz.title = body.title;
    if (body.description !== undefined) quiz.description = body.description;
    if (body.subject !== undefined) quiz.subject = body.subject;
    if (body.instructions !== undefined) quiz.instructions = body.instructions;
    if (body.coverImageUrl !== undefined) quiz.coverImageUrl = body.coverImageUrl;
    if (body.status !== undefined) quiz.status = body.status;
    if (body.questions !== undefined) {
      quiz.questions = body.questions.map((q, idx) => ({
        ...q,
        id: q.id || new mongoose.Types.ObjectId().toString(),
        order: q.order !== undefined ? q.order : idx,
      })) as any;
    }
    if (body.settings !== undefined) {
      const currentSettings = (quiz.settings as any)?.toObject
        ? (quiz.settings as any).toObject()
        : quiz.settings || {};
      quiz.settings = { ...currentSettings, ...body.settings } as any;
    }

    await quiz.save();

    res.status(200).json({
      quiz: {
        id: quiz._id.toString(),
        title: quiz.title,
        description: quiz.description,
        subject: quiz.subject,
        instructions: quiz.instructions,
        coverImageUrl: quiz.coverImageUrl,
        creatorId: quiz.creatorId.toString(),
        status: quiz.status,
        questions: quiz.questions,
        totalQuestions: quiz.totalQuestions,
        totalDurationSeconds: quiz.totalDurationSeconds,
        settings: quiz.settings,
        scheduledAt: quiz.scheduledAt ? quiz.scheduledAt.toISOString() : null,
        scheduledTimezone: quiz.scheduledTimezone,
        createdAt: quiz.createdAt.toISOString(),
        updatedAt: quiz.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteQuiz(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const quiz = await Quiz.findOne({
      _id: id,
      creatorId: teacherId,
    });

    if (!quiz) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    // CRITICAL: Prevent deletion of quizzes that currently have an active live session
    const activeSession = await LiveSession.findOne({
      quizId: id,
      state: { $in: ['CREATED', 'WAITING', 'IN_PROGRESS', 'PAUSED'] },
    });

    if (activeSession) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Cannot delete quiz while a live session is currently active. End the session first.',
      });
      return;
    }

    await Quiz.deleteOne({ _id: id });

    res.status(200).json({
      message: 'Quiz deleted successfully',
      id,
    });
  } catch (error) {
    next(error);
  }
}

export async function duplicateQuiz(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const original = await Quiz.findOne({
      _id: id,
      creatorId: teacherId,
    });

    if (!original) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    // Clone questions with fresh ids
    const clonedQuestions = original.questions.map((q) => ({
      ...q,
      id: new mongoose.Types.ObjectId().toString(),
      options: q.options.map((opt) => ({ ...opt })),
    }));

    const copy = await Quiz.create({
      title: `${original.title} (Copy)`,
      description: original.description,
      subject: original.subject,
      instructions: original.instructions,
      coverImageUrl: original.coverImageUrl,
      creatorId: new mongoose.Types.ObjectId(teacherId),
      status: 'draft',
      questions: clonedQuestions,
      totalQuestions: clonedQuestions.length,
      totalDurationSeconds: original.totalDurationSeconds,
      settings: original.settings,
      scheduledAt: null,
      scheduledTimezone: original.scheduledTimezone,
    });

    res.status(201).json({
      quiz: {
        id: copy._id.toString(),
        title: copy.title,
        description: copy.description,
        subject: copy.subject,
        instructions: copy.instructions,
        coverImageUrl: copy.coverImageUrl,
        creatorId: copy.creatorId.toString(),
        status: copy.status,
        questions: copy.questions,
        totalQuestions: copy.totalQuestions,
        totalDurationSeconds: copy.totalDurationSeconds,
        settings: copy.settings,
        createdAt: copy.createdAt.toISOString(),
        updatedAt: copy.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function scheduleQuiz(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;
    const { scheduledAt, timezone = 'Asia/Kolkata' } = req.body as ScheduleQuizInput;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const quiz = await Quiz.findOne({
      _id: id,
      creatorId: teacherId,
    });

    if (!quiz) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    const scheduledDate = new Date(scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid scheduled date' });
      return;
    }

    quiz.scheduledAt = scheduledDate;
    quiz.scheduledTimezone = timezone;
    quiz.status = 'scheduled';
    await quiz.save();

    res.status(200).json({
      message: 'Quiz scheduled successfully',
      quiz: {
        id: quiz._id.toString(),
        title: quiz.title,
        status: quiz.status,
        scheduledAt: quiz.scheduledAt.toISOString(),
        scheduledTimezone: quiz.scheduledTimezone,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelSchedule(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Bad Request', message: 'Invalid Quiz ID' });
      return;
    }

    const quiz = await Quiz.findOne({
      _id: id,
      creatorId: teacherId,
    });

    if (!quiz) {
      res.status(404).json({ error: 'Not Found', message: 'Quiz not found or unauthorized' });
      return;
    }

    quiz.scheduledAt = null;
    quiz.status = 'draft';
    await quiz.save();

    res.status(200).json({
      message: 'Quiz schedule cancelled successfully',
      quiz: {
        id: quiz._id.toString(),
        title: quiz.title,
        status: quiz.status,
        scheduledAt: null,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listScheduledQuizzes(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const teacherId = req.user!.sub;

    const quizzes = await Quiz.find({
      creatorId: teacherId,
      status: 'scheduled',
      scheduledAt: { $ne: null },
    })
      .sort({ scheduledAt: 1 })
      .lean();

    const formatted = quizzes.map((q) => ({
      id: q._id.toString(),
      title: q.title,
      subject: q.subject,
      questionCount: q.questions?.length || 0,
      totalDurationSeconds: q.totalDurationSeconds || 0,
      scheduledAt: q.scheduledAt ? q.scheduledAt.toISOString() : null,
      scheduledTimezone: q.scheduledTimezone,
    }));

    res.status(200).json({
      scheduledQuizzes: formatted,
    });
  } catch (error) {
    next(error);
  }
}
