import { AnswerColor } from '../constants/colors.js';

export interface QuestionOption {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  order: number;
  text: string;
  imageUrl?: string;
  durationSeconds: number;
  options: [QuestionOption, QuestionOption, QuestionOption, QuestionOption]; // Exactly 4 options
  correctOptionId: string;
  explanation?: string;
}

export type QuizStatus = 'draft' | 'published';

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  subject?: string;
  coverImageUrl?: string;
  creatorId: string;
  creatorName?: string;
  status: QuizStatus;
  questions: Question[];
  totalQuestions: number;
  totalDurationSeconds: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuizSummary {
  id: string;
  title: string;
  description?: string;
  subject?: string;
  creatorId: string;
  status: QuizStatus;
  questionCount: number;
  totalDurationSeconds: number;
  createdAt: string;
  updatedAt: string;
}
