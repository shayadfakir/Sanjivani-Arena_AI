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

export const CreateQuizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { message: 'Title must be at least 3 characters' })
    .max(APP_LIMITS.MAX_TITLE_LENGTH, { message: 'Title too long' }),
  description: z.string().trim().max(APP_LIMITS.MAX_DESCRIPTION_LENGTH).optional(),
  subject: z.string().trim().max(50).optional(),
  coverImageUrl: z.string().url().optional().or(z.literal('')),
  questions: z
    .array(QuestionSchema)
    .min(APP_LIMITS.MIN_QUESTIONS_PER_QUIZ, { message: 'Quiz must contain at least 1 question' })
    .max(APP_LIMITS.MAX_QUESTIONS_PER_QUIZ, { message: 'Quiz cannot exceed 50 questions' }),
});

export const UpdateQuizSchema = CreateQuizSchema.partial().extend({
  status: z.enum(['draft', 'published']).optional(),
});

export type CreateQuizInput = z.infer<typeof CreateQuizSchema>;
export type UpdateQuizInput = z.infer<typeof UpdateQuizSchema>;
export type QuestionInput = z.infer<typeof QuestionSchema>;
