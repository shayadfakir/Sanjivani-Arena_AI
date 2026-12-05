import React, { useEffect, useState, useRef } from 'react';
import {
  Wifi,
  WifiOff,
  CheckCircle2,
  Clock,
  Sparkles,
  Trophy,
  AlertCircle,
  Flame,
  GraduationCap,
  Zap,
} from 'lucide-react';
import { createQuizSocket, type TypedSocketClient } from '../api/socket';
import { fastJoinSession } from '../api/session';
import type {
  AnswerColor,
  StudentQuestionDTO,
} from '@classquiz/shared';
import { COLOR_CONFIGS } from '@classquiz/shared';

interface StudentPlayPageProps {
  initialRoomCode?: string;
}

export const StudentPlayPage: React.FC<StudentPlayPageProps> = ({
  initialRoomCode = '',
}) => {
  // Join State (Fast Join: Room PIN + Display Name + Roll No / PRN only — zero login!)
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [displayName, setDisplayName] = useState(
    () => sessionStorage.getItem('classquiz_student_name') || ''
  );
  const [prn, setPrn] = useState(
    () => sessionStorage.getItem('classquiz_student_prn') || ''
  );
  const [guestToken, setGuestToken] = useState<string>('');
  const [hasJoined, setHasJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Live Session & Quiz Engine State
  const [sessionId, setSessionId] = useState<string>('');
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

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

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
    if (!hasJoined || !guestToken) return;

    const socket = createQuizSocket(guestToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsOnline(true);
      if (roomCode) {
        socket.emit('session:join', {
          roomCode,
          displayName,
          prn: prn || undefined,
        } as any);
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
      setQuestionPhase('ANSWER_SUBMITTED');
    });

    socket.on('question:locked', () => {
      // Functional update prevents stale closure bug!
      setQuestionPhase((prev) => (prev !== 'ANSWER_SUBMITTED' ? 'QUESTION_LOCKED' : prev));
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

    socket.on('session:error', (err) => {
      setJoinError(err.message || 'Session connection error');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [hasJoined, guestToken, roomCode, displayName, prn]);

  // Handle Join Form Submission (Fast Join)
  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode || roomCode.length !== 6) {
      setJoinError('Please enter a valid 6-character room PIN');
      return;
    }
    if (!displayName.trim()) {
      setJoinError('Please enter your name');
      return;
    }

    try {
      setJoining(true);
      setJoinError(null);
      const res = await fastJoinSession({
        roomCode: roomCode.toUpperCase().trim(),
        displayName: displayName.trim(),
        prn: prn.trim() || undefined,
      });

      sessionStorage.setItem('classquiz_guest_token', res.token);
      sessionStorage.setItem('classquiz_student_name', res.displayName);
      if (res.prn) sessionStorage.setItem('classquiz_student_prn', res.prn);

      setGuestToken(res.token);
      setSessionId(res.sessionId);
      setQuizTitle(res.quizTitle);
      setHasJoined(true);
    } catch (err: any) {
      setJoinError(err.message || 'Room not found or session has ended');
    } finally {
      setJoining(false);
    }
  };

  // Submit Answer Color
  const handleColorSelect = (color: AnswerColor) => {
    if (questionPhase !== 'QUESTION_ACTIVE' || !socketRef.current || !sessionId || !currentQuestion) {
      return;
    }

    setSelectedColor(color);
    setQuestionPhase('ANSWER_SUBMITTED');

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

  const handleLeaveOrReset = () => {
    socketRef.current?.disconnect();
    setHasJoined(false);
    setGuestToken('');
    setRoomCode('');
    setCurrentQuestion(null);
    setPersonalScore(null);
    setQuestionPhase('WAITING');
    setJoinError(null);
  };

  // 1. Join PIN Screen
  if (!hasJoined) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-white flex flex-col justify-center px-4 py-8 max-w-md mx-auto font-['Plus_Jakarta_Sans']">
        <div className="text-center space-y-3 mb-7">
          <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center mx-auto shadow-md border border-slate-200">
            <img
              src="/brand/sanjivani-logo.png"
              alt="Sanjivani Arena"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Sanjivani <span className="text-rose-500">Arena</span>
            </h1>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mt-1">
              Think. Answer. Compete.
            </p>
          </div>
          <p className="text-slate-300 text-sm">Enter the 6-character PIN shown on the classroom projector</p>
        </div>

        <form onSubmit={handleJoinByCode} className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5 shadow-xl">
          {joinError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{joinError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Room PIN
            </label>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
              placeholder="e.g. 7X9K2B"
              maxLength={6}
              className="w-full text-center font-mono text-3xl font-black tracking-widest py-3 px-4 rounded-xl bg-[#0B1120] border border-white/[0.08] text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Your Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              required
              className="w-full py-3 px-4 rounded-xl bg-[#0B1120] border border-white/[0.08] text-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-base font-semibold"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Roll No / PRN
              </label>
              <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                Recommended for Grades
              </span>
            </div>
            <input
              type="text"
              value={prn}
              onChange={(e) => setPrn(e.target.value.toUpperCase())}
              placeholder="e.g. 2026CS042 or Roll 15"
              className="w-full py-3 px-4 rounded-xl bg-[#0B1120] border border-white/[0.08] text-emerald-300 placeholder-slate-500 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-semibold uppercase"
            />
            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              Included in faculty attendance & CSV grade exports.
            </p>
          </div>

          <div className="p-3 bg-slate-800/70 border border-slate-700 rounded-xl flex items-center gap-2.5 text-xs text-slate-300">
            <Zap className="w-4 h-4 shrink-0 text-rose-400" />
            <span>
              <strong>Instant Fast Join:</strong> No password or account needed.
            </span>
          </div>

          <button
            type="submit"
            disabled={joining || roomCode.length !== 6 || !displayName.trim()}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base transition-colors shadow-sm disabled:opacity-50"
          >
            {joining ? 'Connecting to Room...' : 'Join Live Quiz'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 max-w-lg mx-auto select-none touch-manipulation">
      {/* Top Mobile Bar */}
      <header className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="font-mono text-xs font-bold text-slate-400 shrink-0">PIN: {roomCode}</span>
          <span className="text-slate-600 shrink-0">•</span>
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-xs font-semibold text-slate-200 truncate max-w-[120px]">
              {displayName}
            </span>
            {prn && (
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 shrink-0">
                {prn}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
          <div className="text-center py-10 space-y-5">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-lg animate-pulse">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-2xl font-black text-white">You're In, {displayName}!</h2>
              {prn && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Roll No / PRN: {prn}</span>
                </div>
              )}
              {quizTitle && <p className="text-slate-300 font-bold text-sm mt-1">{quizTitle}</p>}
              <p className="text-slate-400 text-xs">
                Watch the classroom projector screen. The quiz will start shortly.
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs text-slate-400 space-y-1 text-left">
              <span className="text-emerald-400 font-bold block flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" /> How to Play:
              </span>
              Read the question and 4 choices on the classroom projector screen. Tap your matching colored button here as fast as possible to earn speed bonuses!
            </div>
          </div>
        )}

        {/* 2. QUESTION ACTIVE */}
        {questionPhase === 'QUESTION_ACTIVE' && currentQuestion && (
          <div className="space-y-4 flex-1 flex flex-col justify-between">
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

            {/* Show question text on mobile if teacher enabled it */}
            {currentQuestion.questionText && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 text-center">
                <h3 className="text-sm font-bold text-white leading-snug">
                  {currentQuestion.questionText}
                </h3>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 flex-1 min-h-[360px]">
              {(['RED', 'BLUE', 'YELLOW', 'GREEN'] as AnswerColor[]).map((colorKey) => {
                const cfg = COLOR_CONFIGS[colorKey];
                const optInfo = currentQuestion.options?.find(o => o.color === colorKey);
                return (
                  <button
                    key={colorKey}
                    onClick={() => handleColorSelect(colorKey)}
                    className={`rounded-3xl shadow-xl flex flex-col items-center justify-center gap-2 active:scale-95 transition-transform duration-100 touch-manipulation focus:outline-none`}
                    style={{ backgroundColor: cfg.hex, color: cfg.id === 'YELLOW' ? '#111827' : '#FFFFFF' }}
                  >
                    {currentQuestion.questionText && optInfo ? (
                      <>
                        <span className="text-2xl font-black">
                          {cfg.shape === 'triangle' ? '▲' : cfg.shape === 'diamond' ? '◆' : cfg.shape === 'circle' ? '●' : '■'}
                        </span>
                        <span className="text-xs font-bold px-2 text-center leading-tight break-words max-w-full">
                          {optInfo.text}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-4xl font-black">
                          {cfg.shape === 'triangle' ? '▲' : cfg.shape === 'diamond' ? '◆' : cfg.shape === 'circle' ? '●' : '■'}
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider opacity-90">
                          {cfg.name}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. ANSWER SUBMITTED */}
        {questionPhase === 'ANSWER_SUBMITTED' && (
          <div className="text-center py-10 space-y-5">
            {selectedColor && (
              <div
                className={`w-20 h-20 rounded-3xl flex items-center justify-center text-3xl font-black mx-auto shadow-2xl animate-bounce`}
                style={{ backgroundColor: COLOR_CONFIGS[selectedColor].hex, color: COLOR_CONFIGS[selectedColor].id === 'YELLOW' ? '#111827' : '#FFFFFF' }}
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

        {/* 5. ANSWER REVEALED */}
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

        {/* 6. LEADERBOARD */}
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
          <div className="text-center py-12 space-y-5">
            <Sparkles className="w-16 h-16 text-emerald-400 mx-auto animate-bounce" />
            <div className="space-y-1">
              <h2 className="text-3xl font-black text-white">Quiz Complete!</h2>
              <p className="text-slate-400 text-sm">Great job participating today, {displayName}!</p>
            </div>
            <button
              onClick={handleLeaveOrReset}
              className="px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold border border-slate-700 transition-colors"
            >
              Join Another Quiz
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center border-t border-slate-800 pt-3 text-[11px] text-slate-500">
        {currentQuestion?.questionText
          ? 'Sanjivani Arena • Questions & Color Key'
          : 'Sanjivani Arena • Think. Answer. Compete.'}
      </footer>
    </div>
  );
};
