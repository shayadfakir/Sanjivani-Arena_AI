import { z } from 'zod';
import { ANSWER_COLORS } from '../constants/colors.js';
import { APP_LIMITS } from '../constants/limits.js';

export const AnswerColorSchema = z.enum(ANSWER_COLORS);

export const CreateSessionSchema = z.object({
  quizId: z.string().min(1, { message: 'Quiz ID is required' }),
  settings: z
    .object({
      allowSpeedBonus: z.boolean().default(true),
      leaderboardDurationSeconds: z.number().int().min(3).max(15).default(6),
      maxParticipants: z
        .number()
        .int()
        .min(APP_LIMITS.MIN_ROOM_CAPACITY)
        .max(APP_LIMITS.MAX_ROOM_CAPACITY)
        .default(APP_LIMITS.DEFAULT_ROOM_CAPACITY),
      autoAdvanceQuestions: z.boolean().default(false),
      allowLateJoin: z.boolean().default(false),
      showQuestionsOnStudentDevice: z.boolean().optional(),
    })
    .default({
      allowSpeedBonus: true,
      leaderboardDurationSeconds: 6,
      maxParticipants: APP_LIMITS.DEFAULT_ROOM_CAPACITY,
      autoAdvanceQuestions: false,
      allowLateJoin: false,
    }),
});

export const JoinSessionSchema = z.object({
  roomCode: z
    .string()
    .trim()
    .length(APP_LIMITS.ROOM_CODE_LENGTH, { message: 'Room code must be exactly 6 characters' })
    .regex(/^[A-Z0-9]{6}$/, { message: 'Room code must be 6 alphanumeric characters' }),
  displayName: z
    .string()
    .trim()
    .min(2, { message: 'Display name must be at least 2 characters' })
    .max(APP_LIMITS.MAX_STUDENT_DISPLAY_NAME_LENGTH, { message: 'Display name too long' }),
  prn: z
    .string()
    .trim()
    .max(30, { message: 'PRN/Roll number too long (max 30 characters)' })
    .optional(),
});

export const FastJoinSessionSchema = z.object({
  roomCode: z
    .string()
    .trim()
    .length(APP_LIMITS.ROOM_CODE_LENGTH, { message: 'Room code must be exactly 6 characters' })
    .regex(/^[A-Z0-9]{6}$/, { message: 'Room code must be 6 alphanumeric characters' }),
  displayName: z
    .string()
    .trim()
    .min(2, { message: 'Display name must be at least 2 characters' })
    .max(APP_LIMITS.MAX_STUDENT_DISPLAY_NAME_LENGTH, { message: 'Display name too long' }),
  prn: z
    .string()
    .trim()
    .max(30, { message: 'PRN/Roll number too long (max 30 characters)' })
    .optional(),
});

export const SubmitAnswerSchema = z.object({
  sessionId: z.string().min(1),
  questionIndex: z.number().int().nonnegative(),
  color: AnswerColorSchema,
});

export type CreateSessionInput = z.infer<typeof CreateSessionSchema>;
export type JoinSessionInput = z.infer<typeof JoinSessionSchema>;
export type FastJoinSessionInput = z.infer<typeof FastJoinSessionSchema>;
export type SubmitAnswerInput = z.infer<typeof SubmitAnswerSchema>;
