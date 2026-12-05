#!/usr/bin/env node
import mongoose from 'mongoose';
import argon2 from 'argon2';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });
dotenv.config();

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/classquiz';

// Schemas matching apps/api/src/models/*.ts accurately
const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['teacher', 'student'], required: true },
    coins: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const QuestionOptionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const QuestionSchema = new mongoose.Schema(
  {
    id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
    order: { type: Number, required: true },
    text: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: '' },
    durationSeconds: { type: Number, required: true, default: 30 },
    options: { type: [QuestionOptionSchema], required: true },
    correctOptionId: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const QuizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    subject: { type: String, default: 'General', trim: true },
    instructions: { type: String, default: '', trim: true },
    coverImageUrl: { type: String, default: '' },
    creatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['draft', 'published', 'scheduled'], default: 'published' },
    questions: { type: [QuestionSchema], default: [] },
    totalQuestions: { type: Number, default: 0 },
    totalDurationSeconds: { type: Number, default: 0 },
    settings: {
      defaultDurationSeconds: { type: Number, default: 30 },
      randomizeQuestions: { type: Boolean, default: false },
      randomizeAnswers: { type: Boolean, default: false },
      showLeaderboard: { type: Boolean, default: true },
      leaderboardDurationSeconds: { type: Number, default: 6 },
      maxParticipants: { type: Number, default: 60 },
    },
  },
  { timestamps: true }
);

const LiveSessionSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    quizTitle: { type: String, required: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    state: { type: String, default: 'COMPLETED' },
    displayToken: { type: String, required: true },
    currentQuestionIndex: { type: Number, default: 3 },
    totalQuestions: { type: Number, required: true },
    participants: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, required: true },
        displayName: { type: String, required: true },
        prn: { type: String, default: '' },
        joinedAt: { type: Date, default: Date.now },
        isOnline: { type: Boolean, default: false },
        totalScore: { type: Number, default: 0 },
        totalCoins: { type: Number, default: 0 },
        streak: { type: Number, default: 0 },
        correctAnswersCount: { type: Number, default: 0 },
        totalResponseTimeMs: { type: Number, default: 0 },
      },
    ],
    startedAt: { type: Date },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

const SubmissionSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'LiveSession', required: true },
    questionIndex: { type: Number, required: true },
    questionId: { type: String, required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, required: true },
    submittedColor: { type: String, enum: ['RED', 'BLUE', 'YELLOW', 'GREEN'], required: true },
    submittedOptionId: { type: String, required: true },
    isCorrect: { type: Boolean, required: true },
    basePoints: { type: Number, default: 0 },
    speedBonus: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    coinsEarned: { type: Number, default: 0 },
    responseTimeMs: { type: Number, default: 0 },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

async function seed() {
  console.log(`Connecting to MongoDB at: ${mongoUri}`);
  await mongoose.connect(mongoUri);

  const User = mongoose.model('User', UserSchema);
  const Quiz = mongoose.model('Quiz', QuizSchema);
  const LiveSession = mongoose.model('LiveSession', LiveSessionSchema);
  const Submission = mongoose.model('Submission', SubmissionSchema);

  const teacherPasswordHash = await argon2.hash('TeacherPass123!');

  // 1. Create / update Demo Teacher
  const teacher = await User.findOneAndUpdate(
    { email: 'teacher@classquiz.com' },
    {
      email: 'teacher@classquiz.com',
      passwordHash: teacherPasswordHash,
      name: 'Teacher Demo',
      role: 'teacher',
      coins: 500,
    },
    { upsert: true, returnDocument: 'after' }
  );

  // Clean out legacy malformed student-login demo accounts if they aren't referenced
  console.log('✔ Teacher account seeded: teacher@classquiz.com / TeacherPass123!');

  // 2. Create Clean Quizzes Matching Exact QuizSchema
  const scienceQuestions = [
    {
      id: 'q_sci_1',
      order: 0,
      text: 'What is the chemical symbol for Gold?',
      options: [
        { id: 'opt_1', text: 'Au' },
        { id: 'opt_2', text: 'Ag' },
        { id: 'opt_3', text: 'Fe' },
        { id: 'opt_4', text: 'Pb' },
      ],
      correctOptionId: 'opt_1',
      durationSeconds: 30,
      explanation: 'Au comes from the Latin word for gold, aurum.',
    },
    {
      id: 'q_sci_2',
      order: 1,
      text: 'Which planet is known as the Red Planet?',
      options: [
        { id: 'opt_1', text: 'Venus' },
        { id: 'opt_2', text: 'Mars' },
        { id: 'opt_3', text: 'Jupiter' },
        { id: 'opt_4', text: 'Saturn' },
      ],
      correctOptionId: 'opt_2',
      durationSeconds: 30,
      explanation: 'Iron oxide on the surface gives Mars its reddish color.',
    },
    {
      id: 'q_sci_3',
      order: 2,
      text: 'What gas do plants absorb during photosynthesis?',
      options: [
        { id: 'opt_1', text: 'Oxygen' },
        { id: 'opt_2', text: 'Nitrogen' },
        { id: 'opt_3', text: 'Carbon Dioxide' },
        { id: 'opt_4', text: 'Hydrogen' },
      ],
      correctOptionId: 'opt_3',
      durationSeconds: 30,
      explanation: 'Plants absorb carbon dioxide (CO2) and release oxygen.',
    },
    {
      id: 'q_sci_4',
      order: 3,
      text: 'What is the boiling point of water at standard pressure?',
      options: [
        { id: 'opt_1', text: '90°C' },
        { id: 'opt_2', text: '100°C' },
        { id: 'opt_3', text: '120°C' },
        { id: 'opt_4', text: '80°C' },
      ],
      correctOptionId: 'opt_2',
      durationSeconds: 30,
      explanation: 'Pure water boils at 100°C (212°F) at 1 atm.',
    },
  ];

  // Clear previously broken seed quizzes for this teacher before re-seeding cleanly
  await Quiz.deleteMany({
    creatorId: teacher._id,
    title: { $in: ['Science GK', 'Mathematics Quiz', 'Computer Networks Basics'] },
  });

  const quiz1 = await Quiz.create({
    title: 'Science GK',
    description: 'Comprehensive general science test covering chemistry, physics, and biology.',
    subject: 'Science',
    instructions: 'Watch the classroom projector screen and choose your matching colored answer button.',
    creatorId: teacher._id,
    status: 'published',
    questions: scienceQuestions,
    totalQuestions: 4,
    totalDurationSeconds: 120,
  });

  const mathQuestions = [
    {
      id: 'q_math_1',
      order: 0,
      text: 'What is the square root of 144?',
      options: [
        { id: 'opt_1', text: '10' },
        { id: 'opt_2', text: '12' },
        { id: 'opt_3', text: '14' },
        { id: 'opt_4', text: '16' },
      ],
      correctOptionId: 'opt_2',
      durationSeconds: 20,
      explanation: '12 × 12 = 144.',
    },
    {
      id: 'q_math_2',
      order: 1,
      text: 'Solve for x: 2x + 6 = 14',
      options: [
        { id: 'opt_1', text: 'x = 3' },
        { id: 'opt_2', text: 'x = 4' },
        { id: 'opt_3', text: 'x = 5' },
        { id: 'opt_4', text: 'x = 8' },
      ],
      correctOptionId: 'opt_2',
      durationSeconds: 20,
      explanation: '2x = 8, so x = 4.',
    },
  ];

  await Quiz.create({
    title: 'Mathematics Quiz',
    description: 'Algebra fundamentals and speed calculation challenge.',
    subject: 'Mathematics',
    instructions: 'Calculate carefully before tapping!',
    creatorId: teacher._id,
    status: 'published',
    questions: mathQuestions,
    totalQuestions: 2,
    totalDurationSeconds: 40,
  });

  // 3. Create Completed Demo Session ABC123 with Fast-Join Guest Students (PRN + Name, no student login!)
  const aaravId = new mongoose.Types.ObjectId('6b024684c2b8da4e42c63f11');
  const priyaId = new mongoose.Types.ObjectId('6b024684c2b8da4e42c63f12');
  const rohanId = new mongoose.Types.ObjectId('6b024684c2b8da4e42c63f13');

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const twoHoursAgo = new Date(now.getTime() - 75 * 60 * 1000);

  await LiveSession.deleteMany({ roomCode: 'ABC123' });

  const liveSession = await LiveSession.create({
    roomCode: 'ABC123',
    quizId: quiz1._id,
    quizTitle: quiz1.title,
    teacherId: teacher._id,
    state: 'COMPLETED',
    displayToken: 'display_token_abc123',
    currentQuestionIndex: 3,
    totalQuestions: 4,
    participants: [
      {
        studentId: aaravId,
        displayName: 'Aarav Sharma',
        prn: 'PRN-2026-001',
        totalScore: 382,
        totalCoins: 382,
        streak: 4,
        correctAnswersCount: 4,
        totalResponseTimeMs: 12000,
        isOnline: false,
        joinedAt: twoHoursAgo,
      },
      {
        studentId: priyaId,
        displayName: 'Priya Singh',
        prn: 'PRN-2026-002',
        totalScore: 355,
        totalCoins: 355,
        streak: 3,
        correctAnswersCount: 4,
        totalResponseTimeMs: 18000,
        isOnline: false,
        joinedAt: twoHoursAgo,
      },
      {
        studentId: rohanId,
        displayName: 'Rohan Mehta',
        prn: 'PRN-2026-003',
        totalScore: 268,
        totalCoins: 268,
        streak: 1,
        correctAnswersCount: 3,
        totalResponseTimeMs: 24000,
        isOnline: false,
        joinedAt: twoHoursAgo,
      },
    ],
    startedAt: twoHoursAgo,
    endedAt: oneHourAgo,
  });

  // 4. Seed Full Question-by-Question Submissions (Matching SubmissionSchema)
  await Submission.deleteMany({ sessionId: liveSession._id });
  const colors = ['RED', 'BLUE', 'YELLOW', 'GREEN'];
  const submissions = [];

  for (let qIdx = 0; qIdx < scienceQuestions.length; qIdx++) {
    const q = scienceQuestions[qIdx];
    const correctIdx = q.options.findIndex((o) => o.id === q.correctOptionId);
    const correctColor = colors[correctIdx];

    submissions.push({
      sessionId: liveSession._id,
      questionIndex: qIdx,
      questionId: q.id,
      studentId: aaravId,
      submittedColor: correctColor,
      submittedOptionId: q.correctOptionId,
      isCorrect: true,
      basePoints: 70,
      speedBonus: 26,
      totalPoints: 96,
      coinsEarned: 96,
      responseTimeMs: 3000,
      submittedAt: new Date(twoHoursAgo.getTime() + (qIdx + 1) * 45000),
    });

    submissions.push({
      sessionId: liveSession._id,
      questionIndex: qIdx,
      questionId: q.id,
      studentId: priyaId,
      submittedColor: correctColor,
      submittedOptionId: q.correctOptionId,
      isCorrect: true,
      basePoints: 70,
      speedBonus: 19,
      totalPoints: 89,
      coinsEarned: 89,
      responseTimeMs: 4500,
      submittedAt: new Date(twoHoursAgo.getTime() + (qIdx + 1) * 45000),
    });

    const rohanCorrect = qIdx !== 2; // misses Q3
    const rohanColor = rohanCorrect ? correctColor : 'RED';
    const rohanOpt = rohanCorrect ? q.correctOptionId : 'opt_1';
    submissions.push({
      sessionId: liveSession._id,
      questionIndex: qIdx,
      questionId: q.id,
      studentId: rohanId,
      submittedColor: rohanColor,
      submittedOptionId: rohanOpt,
      isCorrect: rohanCorrect,
      basePoints: rohanCorrect ? 70 : 0,
      speedBonus: rohanCorrect ? 19 : 0,
      totalPoints: rohanCorrect ? 89 : 0,
      coinsEarned: rohanCorrect ? 89 : 0,
      responseTimeMs: 6000,
      submittedAt: new Date(twoHoursAgo.getTime() + (qIdx + 1) * 45000),
    });
  }

  await Submission.create(submissions);

  console.log('✔ Quizzes, sample session ABC123, PRNs, and 12 real submissions seeded successfully!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
