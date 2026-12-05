import { z } from 'zod';
import { APP_LIMITS } from '../constants/limits.js';

export const QuestionOptionSchema = z.object({
  id: z.string().min(1),
  text: z
    .string()
    .trim()
    .min(1, { message: 'Option text cannot be empty' })
    .max(APP_LIMITS.MAX_OPTION_TEXT_LENGTH, { message: 'Option text too long' }),
});

export const QuestionSchema = z
  .object({
    id: z.string().optional(),
    order: z.number().int().nonnegative(),
    text: z
      .string()
      .trim()
      .min(3, { message: 'Question must be at least 3 characters' })
      .max(APP_LIMITS.MAX_QUESTION_TEXT_LENGTH, { message: 'Question text too long' }),
    imageUrl: z.string().url().optional().or(z.literal('')),
    durationSeconds: z
      .number()
      .int()
      .refine((val) => (APP_LIMITS.ALLOWED_DURATIONS_SECONDS as readonly number[]).includes(val), {
        message: 'Invalid question duration',
      }),
    options: z
      .array(QuestionOptionSchema)
      .length(APP_LIMITS.EXACT_OPTIONS_COUNT, { message: 'Question must have exactly 4 options' }),
    correctOptionId: z.string().min(1, { message: 'Must designate a correct option' }),
    explanation: z.string().max(500).optional(),
  })
  .refine(
    (q) => q.options.some((opt) => opt.id === q.correctOptionId),
    {
      message: 'correctOptionId must match one of the 4 options',
      path: ['correctOptionId'],
    }
  );

const QuizSettingsFields = {
  defaultDurationSeconds: z.number().int().min(10).max(120),
  randomizeQuestions: z.boolean(),
  randomizeAnswers: z.boolean(),
  showLeaderboard: z.boolean(),
  showQuestionsOnStudentDevice: z.boolean(),
  leaderboardDurationSeconds: z.number().int().min(3).max(15),
  maxParticipants: z
    .number()
    .int()
    .min(APP_LIMITS.MIN_ROOM_CAPACITY)
    .max(APP_LIMITS.MAX_ROOM_CAPACITY),
};

export const QuizSettingsSchema = z.object({
  defaultDurationSeconds: QuizSettingsFields.defaultDurationSeconds.default(30),
  randomizeQuestions: QuizSettingsFields.randomizeQuestions.default(false),
  randomizeAnswers: QuizSettingsFields.randomizeAnswers.default(false),
  showLeaderboard: QuizSettingsFields.showLeaderboard.default(true),
  showQuestionsOnStudentDevice: QuizSettingsFields.showQuestionsOnStudentDevice.default(false),
  leaderboardDurationSeconds: QuizSettingsFields.leaderboardDurationSeconds.default(6),
  maxParticipants: QuizSettingsFields.maxParticipants.default(APP_LIMITS.DEFAULT_ROOM_CAPACITY),
});

export const UpdateQuizSettingsSchema = z.object(QuizSettingsFields).partial();

export const CreateQuizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { message: 'Title must be at least 3 characters' })
    .max(APP_LIMITS.MAX_TITLE_LENGTH, { message: 'Title too long' }),
  description: z.string().trim().max(APP_LIMITS.MAX_DESCRIPTION_LENGTH).optional().default(''),
  subject: z.string().trim().max(50).optional().default('General'),
  instructions: z.string().trim().max(1000).optional().default(''),
  coverImageUrl: z.string().url().optional().or(z.literal('')).default(''),
  status: z.enum(['draft', 'published', 'scheduled']).default('draft'),
  questions: z
    .array(QuestionSchema)
    .max(APP_LIMITS.MAX_QUESTIONS_PER_QUIZ, { message: 'Quiz cannot exceed 50 questions' })
    .default([]),
  settings: QuizSettingsSchema.default({
    defaultDurationSeconds: 30,
    randomizeQuestions: false,
    randomizeAnswers: false,
    showLeaderboard: true,
    showQuestionsOnStudentDevice: false,
    leaderboardDurationSeconds: 6,
    maxParticipants: APP_LIMITS.DEFAULT_ROOM_CAPACITY,
  }),
});

export const UpdateQuizSchema = z.object({
  title: CreateQuizSchema.shape.title.optional(),
  description: z.string().trim().max(500).optional(),
  subject: z.string().trim().max(50).optional(),
  instructions: z.string().trim().max(1000).optional(),
  coverImageUrl: z.string().url().optional().or(z.literal('')).optional(),
  status: z.enum(['draft', 'published', 'scheduled']).optional(),
  questions: z
    .array(QuestionSchema)
    .max(APP_LIMITS.MAX_QUESTIONS_PER_QUIZ, { message: 'Quiz cannot exceed 50 questions' })
    .optional(),
  settings: UpdateQuizSettingsSchema.optional(),
});

export const ScheduleQuizSchema = z.object({
  scheduledAt: z.string().datetime({ message: 'Must be a valid ISO datetime' }),
  timezone: z.string().default('Asia/Kolkata'),
});

export type CreateQuizInput = z.infer<typeof CreateQuizSchema>;
export type UpdateQuizInput = z.infer<typeof UpdateQuizSchema>;
export type QuestionInput = z.infer<typeof QuestionSchema>;
export type ScheduleQuizInput = z.infer<typeof ScheduleQuizSchema>;
