import React, { useEffect, useState, useRef } from 'react';
import {
  Smartphone,
  Wifi,
  WifiOff,
  CheckCircle2,
  Clock,
  Sparkles,
  Trophy,
  AlertCircle,
  Flame,
} from 'lucide-react';
import { createQuizSocket, type TypedSocketClient } from '../api/socket';
import { fetchSessionByRoomCode } from '../api/session';
import { useAuth } from '../context/AuthContext';
import type {
  AnswerColor,
  StudentQuestionDTO,
} from '@classquiz/shared';
import { COLOR_CONFIGS } from '@classquiz/shared';

interface StudentPlayPageProps {
  initialSessionId?: string;
  initialRoomCode?: string;
}

export const StudentPlayPage: React.FC<StudentPlayPageProps> = ({
  initialSessionId,
  initialRoomCode = '',
}) => {
  const { user, accessToken } = useAuth();

  // Join State
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [hasJoined, setHasJoined] = useState(Boolean(initialSessionId));
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Live Session & Quiz Engine State
  const [sessionId, setSessionId] = useState<string>(initialSessionId || '');
  const [quizTitle, setQuizTitle] = useState('');
  const [isOnline, setIsOnline] = useState(true);

  // Question State
  const [currentQuestion, setCurrentQuestion] = useState<StudentQuestionDTO | null>(null);
  const [questionPhase, setQuestionPhase] = useState<
    'WAITING' | 'QUESTION_ACTIVE' | 'ANSWER_SUBMITTED' | 'QUESTION_LOCKED' | 'ANSWER_REVEALED' | 'LEADERBOARD' | 'COMPLETED'
  >('WAITING');
  const [selectedColor, setSelectedColor] = useState<AnswerColor | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  // Private Personal Score Result
  const [personalScore, setPersonalScore] = useState<{
    isCorrect: boolean;
    questionPoints: number;
    basePoints?: number;
    speedBonus?: number;
    totalPoints: number;
    coins: number;
    rank: number;
    rankDelta?: number;
    streak: number;
  } | null>(null);

  const socketRef = useRef<TypedSocketClient | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Client-Side Synchronized Countdown Timer (Calculated strictly from server endsAt)
  useEffect(() => {
    if (questionPhase === 'QUESTION_ACTIVE' && currentQuestion?.endsAt) {
      const endsTime = new Date(currentQuestion.endsAt).getTime();

      const updateTimer = () => {
        const now = Date.now();
        const diff = Math.max(0, Math.ceil((endsTime - now) / 1000));
        setRemainingSeconds(diff);
        if (diff <= 0 && timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
      };

      updateTimer();
      timerIntervalRef.current = setInterval(updateTimer, 250);

      return () => {
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
      };
    }
  }, [questionPhase, currentQuestion?.endsAt]);

  // Connect Socket when joined
  useEffect(() => {
    if (!hasJoined || !accessToken) return;

    const socket = createQuizSocket(accessToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsOnline(true);
      if (roomCode) {
        socket.emit('session:join', { roomCode, displayName });
      }
    });

    socket.on('disconnect', () => {
      setIsOnline(false);
    });

    socket.on('session:joined', (data) => {
      setSessionId(data.sessionId);
      setQuizTitle(data.quizTitle);
      if (data.state === 'WAITING' || data.state === 'CREATED') {
        setQuestionPhase('WAITING');
      }
    });

    // Authoritative Student Question Payload (Anti-cheating: No text, No answers)
    socket.on('question:student', (data) => {
      setCurrentQuestion(data);
      setSelectedColor(null);
      setPersonalScore(null);
      if (data.hasSubmitted) {
        setQuestionPhase('ANSWER_SUBMITTED');
      } else {
        setQuestionPhase('QUESTION_ACTIVE');
      }
    });

    socket.on('answer:accepted', ({ color }) => {
      setSelectedColor(color);
      setQuestionPhase('ANSWER_SUBMITTED');
    });

    socket.on('answer:rejected', () => {
      // If rejected, remain locked or submitted
      setQuestionPhase('ANSWER_SUBMITTED');
    });

    socket.on('question:locked', () => {
      if (questionPhase !== 'ANSWER_SUBMITTED') {
        setQuestionPhase('QUESTION_LOCKED');
      }
    });

    socket.on('question:revealed', () => {
      setQuestionPhase('ANSWER_REVEALED');
    });

    socket.on('student:personal-score', (scoreData) => {
      setPersonalScore(scoreData);
      setQuestionPhase('ANSWER_REVEALED');
    });

    socket.on('leaderboard:updated', () => {
      setQuestionPhase('LEADERBOARD');
    });

    socket.on('session:completed', () => {
      setQuestionPhase('COMPLETED');
    });

    socket.on('session:ended', () => {
      setQuestionPhase('COMPLETED');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [hasJoined, accessToken, roomCode, displayName]);

  // Handle Join Form Submission
  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode || roomCode.length !== 6) {
      setJoinError('Please enter a valid 6-character room PIN');
      return;
    }

    try {
      setJoining(true);
      setJoinError(null);
      const data = await fetchSessionByRoomCode(roomCode);
      setSessionId(data.session.id);
      setQuizTitle(data.session.quizTitle);
      setHasJoined(true);
    } catch (err: any) {
      setJoinError(err.response?.data?.message || 'Room not found or session has ended');
    } finally {
      setJoining(false);
    }
  };

  // Submit Answer Color
  const handleColorSelect = (color: AnswerColor) => {
    if (questionPhase !== 'QUESTION_ACTIVE' || !socketRef.current || !sessionId || !currentQuestion) {
      return;
    }

    // Immediately disable on client
    setSelectedColor(color);
    setQuestionPhase('ANSWER_SUBMITTED');

    // Emit atomic submission to server
    socketRef.current.emit(
      'student:answer-submit',
      {
        sessionId,
        questionIndex: currentQuestion.questionNumber - 1,
        color,
      },
      (res) => {
        if (!res?.success) {
          console.warn('Submission response:', res?.error);
        }
      }
    );
  };

  // 1. Join PIN Screen
  if (!hasJoined) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-center px-4 py-8 max-w-md mx-auto">
        <div className="text-center space-y-3 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-black mx-auto shadow-lg shadow-emerald-500/20">
            <Smartphone className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-black tracking-tight">ClassQuiz Live</h1>
          <p className="text-slate-400 text-sm">Enter the 6-character PIN shown on the projector screen</p>
        </div>

        <form onSubmit={handleJoinByCode} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl">
          {joinError && (
            <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-2xl text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{joinError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Room PIN
            </label>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
              placeholder="e.g. 7X9K2B"
              maxLength={6}
              className="w-full text-center font-mono text-3xl font-black tracking-widest py-3 px-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 uppercase"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Your Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter your name"
              required
              className="w-full py-3 px-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400 text-base font-semibold"
            />
          </div>

          <button
            type="submit"
            disabled={joining || roomCode.length !== 6}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 text-slate-950 font-black text-lg transition-all shadow-xl shadow-emerald-500/20 disabled:opacity-50 active:scale-98"
          >
            {joining ? 'Connecting...' : 'Join Classroom Quiz'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 max-w-lg mx-auto select-none touch-manipulation">
      {/* Top Mobile Bar */}
      <header className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-slate-400">PIN: {roomCode}</span>
          <span className="text-slate-600">•</span>
          <span className="text-xs font-semibold text-slate-300 truncate max-w-[140px]">
            {displayName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isOnline ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 font-bold">
              <Wifi className="w-3 h-3" /> Online
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[11px] text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20 font-bold">
              <WifiOff className="w-3 h-3" /> Reconnecting
            </span>
          )}
        </div>
      </header>

      {/* Main Experience: Strict Anti-Cheating Colored Buttons */}
      <main className="my-auto py-4 flex-1 flex flex-col justify-center">
        {/* 1. LOBBY WAITING SCREEN */}
        {questionPhase === 'WAITING' && (
          <div className="text-center py-12 space-y-5">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-lg animate-pulse">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-black text-white">You're In!</h2>
              {quizTitle && <p className="text-emerald-400 font-bold text-sm">{quizTitle}</p>}
              <p className="text-slate-400 text-sm">
                Watch the classroom projector screen. The quiz will start shortly.
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs text-slate-400 space-y-1">
              <span className="text-emerald-400 font-bold block">How to Play:</span>
              Read the question and answer choices on the classroom projector. Tap your matching colored button here as fast as you can!
            </div>
          </div>
        )}

        {/* 2. QUESTION ACTIVE: 4 MASSIVE COLOR BUTTONS (ZERO TEXT EXPOSURE) */}
        {questionPhase === 'QUESTION_ACTIVE' && currentQuestion && (
          <div className="space-y-4 flex-1 flex flex-col justify-between">
            {/* Top Indicator: Question Number & Live Remaining Seconds */}
            <div className="flex items-center justify-between bg-slate-900 border border-slate-800 px-4 py-2.5 rounded-2xl">
              <span className="text-xs uppercase font-extrabold tracking-wider text-slate-300">
                Q {currentQuestion.questionNumber} of {currentQuestion.totalQuestions}
              </span>
              <div
                className={`flex items-center gap-1.5 font-mono text-base font-black ${
                  remainingSeconds <= 5 ? 'text-red-400 animate-pulse' : 'text-emerald-400'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{remainingSeconds}s</span>
              </div>
            </div>

            {/* 4 Massive Equal-Sized Colored Tap Buttons */}
            <div className="grid grid-cols-2 gap-3 flex-1 min-h-[360px]">
              {(['RED', 'BLUE', 'YELLOW', 'GREEN'] as AnswerColor[]).map((colorKey) => {
                const cfg = COLOR_CONFIGS[colorKey];
                return (
                  <button
                    key={colorKey}
                    onClick={() => handleColorSelect(colorKey)}
                    className={`${cfg.bgClass} rounded-3xl shadow-xl flex flex-col items-center justify-center gap-2 text-white active:scale-95 transition-transform duration-100 touch-manipulation focus:outline-none`}
                  >
                    <span className="text-4xl font-black">
                      {cfg.shape === 'triangle' ? '▲' : cfg.shape === 'diamond' ? '◆' : cfg.shape === 'circle' ? '●' : '■'}
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider opacity-90">
                      {cfg.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. ANSWER SUBMITTED SCREEN */}
        {questionPhase === 'ANSWER_SUBMITTED' && (
          <div className="text-center py-10 space-y-5">
            {selectedColor && (
              <div
                className={`w-20 h-20 rounded-3xl ${COLOR_CONFIGS[selectedColor].bgClass} text-white flex items-center justify-center text-3xl font-black mx-auto shadow-2xl animate-bounce`}
              >
                {COLOR_CONFIGS[selectedColor].shape === 'triangle'
                  ? '▲'
                  : COLOR_CONFIGS[selectedColor].shape === 'diamond'
                  ? '◆'
                  : COLOR_CONFIGS[selectedColor].shape === 'circle'
                  ? '●'
                  : '■'}
              </div>
            )}
            <div className="space-y-1">
              <h2 className="text-2xl font-black text-white">Answer Submitted!</h2>
              <p className="text-slate-400 text-sm">
                Answer recorded on server. Watch the classroom projector for results!
              </p>
            </div>
          </div>
        )}

        {/* 4. QUESTION LOCKED */}
        {questionPhase === 'QUESTION_LOCKED' && (
          <div className="text-center py-12 space-y-4">
            <Clock className="w-14 h-14 text-amber-400 mx-auto animate-pulse" />
            <h2 className="text-2xl font-black text-white">Time's Up!</h2>
            <p className="text-slate-400 text-sm">Calculating classroom scores...</p>
          </div>
        )}

        {/* 5. ANSWER REVEALED (PRIVATE RESULT FOR THIS STUDENT) */}
        {questionPhase === 'ANSWER_REVEALED' && personalScore && (
          <div className="text-center py-8 space-y-5">
            <div
              className={`w-16 h-16 rounded-3xl flex items-center justify-center mx-auto text-2xl font-black shadow-xl ${
                personalScore.isCorrect
                  ? 'bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400'
                  : 'bg-red-500/20 border-2 border-red-400 text-red-400'
              }`}
            >
              {personalScore.isCorrect ? '✓' : '✗'}
            </div>

            <div className="space-y-1">
              <h2 className="text-3xl font-black text-white">
                {personalScore.isCorrect ? 'Correct!' : 'Incorrect'}
              </h2>
              <p className="text-base font-bold text-emerald-400">
                +{personalScore.questionPoints} points
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Score</span>
                <span className="font-mono text-xl font-black text-white">
                  {personalScore.totalPoints}
                </span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Current Rank</span>
                <span className="font-mono text-xl font-black text-amber-400">
                  #{personalScore.rank}
                </span>
              </div>
            </div>

            {personalScore.streak >= 2 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 text-red-300 text-xs font-bold border border-red-500/30">
                <Flame className="w-4 h-4 fill-current text-red-400" />
                <span>{personalScore.streak} Answer Streak!</span>
              </div>
            )}
          </div>
        )}

        {/* 6. LEADERBOARD VIEW */}
        {questionPhase === 'LEADERBOARD' && (
          <div className="text-center py-10 space-y-4">
            <Trophy className="w-14 h-14 text-amber-400 mx-auto" />
            <h2 className="text-2xl font-black text-white">Look at the Board!</h2>
            <p className="text-slate-400 text-sm">
              Check the classroom projector to see if you made the Top 10!
            </p>
          </div>
        )}

        {/* 7. COMPLETED SCREEN */}
        {questionPhase === 'COMPLETED' && (
          <div className="text-center py-12 space-y-4">
            <Sparkles className="w-16 h-16 text-emerald-400 mx-auto animate-bounce" />
            <h2 className="text-3xl font-black text-white">Quiz Complete!</h2>
            <p className="text-slate-400 text-sm">Great job participating today!</p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center border-t border-slate-800 pt-3 text-[11px] text-slate-500">
        ClassQuiz Mobile Answer Key • Anti-Cheating Active
      </footer>
    </div>
  );
};
