import React, { useEffect, useState, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Users,
  Maximize2,
  Minimize2,
  Sparkles,
  Wifi,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Trophy,
  Play,
  SkipBack,
  SkipForward,
  Lock,
} from 'lucide-react';
import { fetchLiveSessionForProjector } from '../api/session';
import { createQuizSocket, type TypedSocketClient } from '../api/socket';
import type {
  LiveSession,
  SessionState,
  ProjectorQuestionDTO,
  LeaderboardItem,
  AnswerColor,
} from '@classquiz/shared';
import { COLOR_CONFIGS } from '@classquiz/shared';

interface ProjectorDisplayPageProps {
  sessionId: string;
  token?: string;
}

export const ProjectorDisplayPage: React.FC<ProjectorDisplayPageProps> = ({
  sessionId,
  token,
}) => {
  const [session, setSession] = useState<LiveSession | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>('WAITING');
  const [activeCount, setActiveCount] = useState(0);
  const [participants, setParticipants] = useState<
    Array<{ studentId: string; displayName: string; prn?: string; isOnline: boolean }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Live Question Engine State
  const [currentQuestion, setCurrentQuestion] = useState<ProjectorQuestionDTO | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [questionPhase, setQuestionPhase] = useState<
    'LOBBY' | 'QUESTION_ACTIVE' | 'QUESTION_LOCKED' | 'ANSWER_REVEALED' | 'LEADERBOARD' | 'COMPLETED'
  >('LOBBY');
  const [answeredCount, setAnsweredCount] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [revealData, setRevealData] = useState<{
    correctColor: AnswerColor;
    correctOptionText: string;
    explanation?: string;
    distribution: Record<AnswerColor, number> & { unanswered: number };
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [finalReport, setFinalReport] = useState<{
    podium: Array<{ rank: 1 | 2 | 3; displayName: string; totalPoints: number; coins: number }>;
    totalParticipants: number;
    classAverageScore: number;
  } | null>(null);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const socketRef = useRef<TypedSocketClient | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchLiveSessionForProjector(sessionId, token);
      setSession(data.session);
      setSessionState(data.session.state);
      setParticipants(
        data.session.participants.map((p) => ({
          studentId: p.studentId,
          displayName: p.displayName,
          prn: (p as any).prn,
          isOnline: p.isOnline,
        }))
      );
      setActiveCount(data.session.activeParticipantsCount);
      if (data.session.state === 'COMPLETED') {
        setQuestionPhase('COMPLETED');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to initialize projector display');
    } finally {
      setLoading(false);
    }
  }, [sessionId, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // QR Code Generation for Lobby (points strictly to Fast Join /play?code=...)
  useEffect(() => {
    if (session && qrCanvasRef.current && questionPhase === 'LOBBY') {
      const joinUrl = `${window.location.origin}/play?code=${session.roomCode}`;
      QRCode.toCanvas(qrCanvasRef.current, joinUrl, {
        width: 220,
        margin: 2,
        color: {
          dark: '#090d16',
          light: '#ffffff',
        },
      }).catch((err) => {
        console.error('Failed to generate projector QR code:', err);
      });
    }
  }, [session, questionPhase]);

  // Client-Side Synchronized Countdown Timer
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

  // Socket.IO Projector Listener
  useEffect(() => {
    const authHeaderToken = token || localStorage.getItem('classquiz_access_token') || '';
    if (!authHeaderToken || !session) return;

    const socket = createQuizSocket(authHeaderToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('session:join', { roomCode: session.roomCode });
    });

    socket.on('session:participant-count', ({ activeParticipants }) => {
      setActiveCount(activeParticipants);
    });

    socket.on('session:participants-list', (data) => {
      setParticipants(data.participants);
    });

    socket.on('session:participant-status', ({ studentId, displayName, prn, isOnline }) => {
      setParticipants((prev) => {
        const idx = prev.findIndex((p) => p.studentId === studentId);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { studentId, displayName, prn: prn ?? updated[idx].prn, isOnline };
          return updated;
        }
        return [...prev, { studentId, displayName, prn, isOnline }];
      });
    });

    socket.on('question:projector', (data) => {
      setSessionState('IN_PROGRESS');
      setCurrentQuestion(data);
      setCurrentQuestionIndex(Math.max(0, data.questionNumber - 1));
      setRevealData(null);
      setAnsweredCount(data.submissionCount || 0);
      setQuestionPhase('QUESTION_ACTIVE');
    });

    socket.on('question:progress', ({ answeredCount: count }) => {
      setAnsweredCount(count);
    });

    socket.on('question:locked', () => {
      setQuestionPhase('QUESTION_LOCKED');
    });

    socket.on('question:revealed', (data) => {
      setRevealData(data);
      setQuestionPhase('ANSWER_REVEALED');
    });

    socket.on('leaderboard:updated', (data) => {
      setSessionState('IN_PROGRESS');
      setCurrentQuestionIndex(data.questionIndex);
      setLeaderboard(data.topParticipants);
      setQuestionPhase('LEADERBOARD');
    });

    socket.on('session:completed', (data) => {
      setFinalReport(data);
      setQuestionPhase('COMPLETED');
    });

    socket.on('session:ended', () => {
      setSessionState('COMPLETED');
      setQuestionPhase('COMPLETED');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, session]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(console.error);
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(console.error);
      setIsFullscreen(false);
    }
  };

  // Direct Presenter Controls on Projector View (so presenter never has to leave projector)
  const handleStartQuiz = () => {
    if (!socketRef.current || !session) return;
    socketRef.current.emit('session:teacher-start', { sessionId: session.id });
  };

  const handlePreviousQuestion = () => {
    if (!socketRef.current || !session || currentQuestionIndex <= 0) return;
    socketRef.current.emit('teacher:previous-question', { sessionId: session.id });
  };

  const handleNextQuestion = () => {
    if (!socketRef.current || !session) return;
    socketRef.current.emit('teacher:next-question', { sessionId: session.id });
  };

  const handleCloseQuestionEarly = () => {
    if (!socketRef.current || !session) return;
    socketRef.current.emit('teacher:question-close', {
      sessionId: session.id,
      questionIndex: currentQuestionIndex,
    });
  };

  const handleShowLeaderboard = () => {
    if (!socketRef.current || !session) return;
    socketRef.current.emit('teacher:show-leaderboard', { sessionId: session.id });
  };

  const totalQuestionsCount = currentQuestion?.totalQuestions || session?.totalQuestions || 0;
  const isLastQuestion = totalQuestionsCount > 0 && currentQuestionIndex + 1 >= totalQuestionsCount;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-16 h-16 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <h2 className="text-2xl font-bold text-white tracking-wide">
          Connecting Classroom Projector...
        </h2>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center space-y-4">
        <AlertTriangle className="w-16 h-16 text-amber-400" />
        <h2 className="text-3xl font-black text-white">Projector Display Unavailable</h2>
        <p className="text-slate-400 max-w-md">{error || 'Session could not be loaded.'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-6 md:p-10 overflow-hidden select-none">
      {/* Top Bar Header */}
      <header className="flex items-center justify-between border-b border-slate-800/80 pb-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-md border border-slate-200 shrink-0">
            <img
              src="/brand/sanjivani-logo.png"
              alt="Sanjivani Arena"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-rose-400">
              Sanjivani Arena • Projector Display
            </span>
            <h1 className="text-xl md:text-2xl font-black tracking-tight text-white">
              {session.quizTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-4 py-2 rounded-2xl">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm font-bold text-slate-200">
              {questionPhase === 'LOBBY'
                ? `Lobby Open (${sessionState})`
                : questionPhase === 'QUESTION_ACTIVE'
                ? `Question ${currentQuestion?.questionNumber} of ${currentQuestion?.totalQuestions}`
                : questionPhase === 'QUESTION_LOCKED'
                ? 'Time Up'
                : questionPhase === 'ANSWER_REVEALED'
                ? 'Answer Revealed'
                : questionPhase === 'LEADERBOARD'
                ? 'Leaderboard'
                : 'Quiz Complete'}
            </span>
          </div>

          <button
            onClick={toggleFullscreen}
            className="p-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-all shadow-md"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>

          <button
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              }
              window.location.href = `/session/${sessionId}/lobby`;
            }}
            className="px-4 py-3 rounded-2xl bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 hover:text-white text-xs font-bold transition-all shadow-md"
            title="Exit Projector View & Return to Lobby"
          >
            Exit Projector
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="my-auto py-6 max-w-7xl mx-auto w-full">
        {/* PHASE 1: LOBBY WAITING SCREEN */}
        {questionPhase === 'LOBBY' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Join Now On Any Smartphone</span>
                </div>
                <h2 className="text-3xl md:text-4xl font-extrabold text-slate-200">
                  Go to <span className="text-white underline decoration-emerald-400 decoration-4 underline-offset-4">{window.location.host}/play</span>
                </h2>
              </div>

              <div className="bg-gradient-to-br from-slate-900 to-slate-900/80 border-2 border-emerald-500/40 rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl text-center space-y-2">
                <p className="text-xs uppercase font-extrabold tracking-widest text-slate-400">
                  Classroom PIN
                </p>
                <div className="font-mono text-6xl sm:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-cyan-300 to-teal-200 tracking-widest">
                  {session.roomCode}
                </div>
              </div>

              <div className="flex items-center gap-5 bg-slate-900/60 border border-slate-800/80 p-4 rounded-3xl">
                <div className="bg-white p-2 rounded-2xl shadow-xl shrink-0">
                  <canvas ref={qrCanvasRef} className="block rounded-lg w-28 h-28" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-bold text-white">Scan with Camera</p>
                  <p className="text-xs text-slate-400">
                    Scan using your mobile camera to join immediately.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 md:p-8 space-y-6 backdrop-blur-sm shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="text-xl md:text-2xl font-black text-white">
                    Joined Students ({activeCount})
                  </h3>
                </div>
                <span className="text-xs text-slate-400 font-medium">
                  Waiting for teacher to start...
                </span>
              </div>

              {participants.length === 0 ? (
                <div className="py-24 text-center space-y-3">
                  <div className="w-16 h-16 rounded-full bg-slate-800/60 border border-slate-700/60 flex items-center justify-center text-slate-500 mx-auto animate-pulse">
                    <Users className="w-8 h-8" />
                  </div>
                  <h4 className="text-xl font-bold text-white">Classroom Lobby is Empty</h4>
                  <p className="text-sm text-slate-400">
                    Enter PIN <span className="font-mono font-bold text-emerald-400">{session.roomCode}</span> on your phone!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[400px] overflow-y-auto pr-2">
                  {participants.map((p) => (
                    <div
                      key={p.studentId}
                      className="bg-slate-800/80 border border-slate-700/70 p-3 rounded-2xl flex items-center gap-2.5 transition-all animate-in fade-in zoom-in-95"
                    >
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#B91C1C] to-amber-500 text-white font-extrabold text-xs flex items-center justify-center uppercase shrink-0">
                        {p.displayName.charAt(0)}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-bold text-white truncate">
                          {p.displayName}
                        </span>
                        {p.prn && (
                          <span className="text-[10px] font-mono font-bold text-emerald-400 truncate">
                            {p.prn}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PHASE 2 & 3: ACTIVE QUESTION & ANSWER REVEAL */}
        {(questionPhase === 'QUESTION_ACTIVE' ||
          questionPhase === 'QUESTION_LOCKED' ||
          questionPhase === 'ANSWER_REVEALED') &&
          currentQuestion && (
            <div className="space-y-6">
              {/* Question Text & Timer Bar */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="px-3.5 py-1 rounded-full bg-rose-500/20 text-rose-300 font-extrabold text-xs tracking-wider uppercase border border-rose-500/30">
                    Question {currentQuestion.questionNumber} of {currentQuestion.totalQuestions}
                  </span>

                  {/* Circular / Box Countdown Timer */}
                  <div
                    className={`flex items-center gap-2 px-5 py-2 rounded-2xl font-mono text-2xl font-black transition-all ${
                      remainingSeconds <= 5
                        ? 'bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse'
                        : 'bg-slate-800 text-emerald-400 border border-slate-700'
                    }`}
                  >
                    <Clock className="w-5 h-5" />
                    <span>{remainingSeconds}s</span>
                  </div>
                </div>

                <h2 className="text-3xl md:text-5xl font-black text-white text-center leading-tight py-4 max-w-4xl mx-auto">
                  {currentQuestion.questionText}
                </h2>
              </div>

              {/* 4 Large Colored Option Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentQuestion.options.map((opt) => {
                  const cfg = COLOR_CONFIGS[opt.color];
                  const isCorrect = revealData?.correctColor === opt.color;
                  const isRevealed = questionPhase === 'ANSWER_REVEALED';
                  const optionCount = revealData?.distribution[opt.color] || 0;

                  return (
                    <div
                      key={opt.color}
                      className={`p-6 rounded-3xl shadow-xl flex items-center justify-between gap-4 transition-all duration-300 ${
                        isRevealed && !isCorrect
                          ? 'opacity-35 scale-95'
                          : isRevealed && isCorrect
                          ? 'ring-8 ring-emerald-400 scale-[1.02] shadow-2xl'
                          : ''
                      }`}
                      style={{ backgroundColor: cfg.hex, color: cfg.id === 'YELLOW' ? '#111827' : '#FFFFFF' }}
                    >
                      <div className="flex items-center gap-4 overflow-hidden">
                        <div className="w-14 h-14 rounded-2xl bg-black/25 flex items-center justify-center font-black text-2xl shrink-0">
                          {cfg.shape === 'triangle' ? '▲' : cfg.shape === 'diamond' ? '◆' : cfg.shape === 'circle' ? '●' : '■'}
                        </div>
                        <p className="text-xl md:text-2xl font-black leading-tight break-words">
                          {opt.text}
                        </p>
                      </div>

                      {isRevealed && (
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="px-3.5 py-1.5 rounded-xl bg-black/40 text-lg font-black font-mono">
                            {optionCount}
                          </span>
                          {isCorrect && (
                            <CheckCircle2 className="w-8 h-8 text-emerald-300 animate-bounce" />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Submission Progress Bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-slate-300 font-semibold">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>
                    Submissions: {answeredCount} / {activeCount} Students
                  </span>
                </div>
                <div className="w-48 h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                    style={{
                      width: `${activeCount > 0 ? (answeredCount / activeCount) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

        {/* PHASE 4: LEADERBOARD SCREEN */}
        {questionPhase === 'LEADERBOARD' && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-8 max-w-4xl mx-auto space-y-6 shadow-2xl">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-md">
                <Trophy className="w-8 h-8" />
              </div>
              <h2 className="text-3xl md:text-4xl font-black text-white">Classroom Leaderboard</h2>
              <p className="text-slate-400 text-sm">Top contenders after this round</p>
            </div>

            <div className="space-y-3 max-h-[440px] overflow-y-auto pr-2">
              {leaderboard.map((item, index) => (
                <div
                  key={item.studentId}
                  className={`p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all ${
                    index === 0
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 shadow-lg shadow-amber-500/5'
                      : index === 1
                      ? 'bg-slate-400/15 border-slate-400/40 text-slate-200'
                      : index === 2
                      ? 'bg-amber-700/15 border-amber-700/40 text-amber-300'
                      : 'bg-slate-800/60 border-slate-700/60 text-white'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="w-8 font-black text-xl text-center">
                      {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                    </span>
                    <span className="font-bold text-lg">{item.displayName}</span>
                    {item.prn && (
                      <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/20">
                        {item.prn}
                      </span>
                    )}
                    {item.rankDelta !== undefined && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5">
                        {item.rankDelta > 0 ? (
                          <span className="text-emerald-400">▲ +{item.rankDelta}</span>
                        ) : item.rankDelta < 0 ? (
                          <span className="text-rose-400">▼ {item.rankDelta}</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    {item.questionPoints > 0 && (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                        +{item.questionPoints}
                      </span>
                    )}
                    {item.streak >= 2 && (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-red-500/20 text-red-300 font-extrabold border border-red-500/30">
                        🔥 {item.streak}
                      </span>
                    )}
                    <span className="font-mono text-xl font-black text-emerald-400">
                      {item.totalPoints} pts
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PHASE 5: COMPLETED SESSION SCREEN */}
        {questionPhase === 'COMPLETED' && (
          <div className="text-center py-12 space-y-8 max-w-3xl mx-auto">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto shadow-2xl shadow-amber-500/20">
              <Trophy className="w-12 h-12" />
            </div>
            <div className="space-y-2">
              <h2 className="text-4xl md:text-5xl font-black text-white">Quiz Completed!</h2>
              <p className="text-slate-400 text-base">Congratulations to all participants!</p>
            </div>

            {finalReport && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                {finalReport.podium.map((winner) => (
                  <div
                    key={`${winner.rank}_${winner.displayName}`}
                    className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-3 shadow-xl"
                  >
                    <span className="text-4xl block">
                      {winner.rank === 1 ? '🥇' : winner.rank === 2 ? '🥈' : '🥉'}
                    </span>
                    <h3 className="text-xl font-bold text-white truncate">{winner.displayName}</h3>
                    <p className="font-mono text-2xl font-black text-emerald-400">
                      {winner.totalPoints} pts
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Presenter Control Bar + Footer */}
      <footer className="border-t border-slate-800/80 pt-4 space-y-3">
        {questionPhase === 'LOBBY' && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3">
            <span className="text-xs font-semibold text-slate-300">
              {participants.length === 0
                ? 'Waiting for at least 1 student to join before starting...'
                : `${participants.length} student${participants.length === 1 ? '' : 's'} ready in lobby`}
            </span>
            <button
              type="button"
              onClick={handleStartQuiz}
              disabled={participants.length === 0}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
                participants.length === 0
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:opacity-95 text-slate-950 shadow-lg shadow-emerald-500/20 active:scale-95'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Quiz Now</span>
            </button>
          </div>
        )}

        {(questionPhase === 'QUESTION_ACTIVE' ||
          questionPhase === 'QUESTION_LOCKED' ||
          questionPhase === 'ANSWER_REVEALED' ||
          questionPhase === 'LEADERBOARD') && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handlePreviousQuestion}
                disabled={currentQuestionIndex <= 0}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                  currentQuestionIndex <= 0
                    ? 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700 active:scale-95'
                }`}
              >
                <SkipBack className="w-4 h-4" />
                <span>Previous Question</span>
              </button>

              {questionPhase === 'QUESTION_ACTIVE' && (
                <button
                  type="button"
                  onClick={handleCloseQuestionEarly}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold transition-all active:scale-95"
                >
                  <Lock className="w-4 h-4" />
                  <span>Reveal Answer Now</span>
                </button>
              )}

              {(questionPhase === 'QUESTION_LOCKED' || questionPhase === 'ANSWER_REVEALED') && (
                <button
                  type="button"
                  onClick={handleShowLeaderboard}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold transition-all active:scale-95"
                >
                  <Trophy className="w-4 h-4" />
                  <span>Show Leaderboard</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-400 hidden sm:inline">
                Q {currentQuestionIndex + 1} / {totalQuestionsCount}
              </span>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:opacity-95 text-slate-950 text-xs font-black shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
              >
                <span>
                  {isLastQuestion
                    ? questionPhase === 'LEADERBOARD'
                      ? 'Finish Quiz & Show Podium'
                      : 'Skip Leaderboard & Finish Quiz'
                    : questionPhase === 'LEADERBOARD'
                    ? 'Next Question'
                    : 'Skip Leaderboard → Next Question'}
                </span>
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-emerald-400" />
            <span>Real-time Authoritative Server Synchronized</span>
          </div>
          <span>Sanjivani Arena • Think. Answer. Compete.</span>
        </div>
      </footer>
    </div>
  );
};
