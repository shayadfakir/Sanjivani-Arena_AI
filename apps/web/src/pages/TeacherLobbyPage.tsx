import React, { useEffect, useState, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Users,
  Play,
  Pause,
  Square,
  ExternalLink,
  Copy,
  Check,
  ArrowLeft,
  Wifi,
  WifiOff,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { fetchLiveSession } from '../api/session';
import { createQuizSocket, type TypedSocketClient } from '../api/socket';
import { useAuth } from '../context/AuthContext';
import type { LiveSession, SessionState } from '@classquiz/shared';

interface ParticipantStatus {
  studentId: string;
  displayName: string;
  isOnline: boolean;
}

interface TeacherLobbyPageProps {
  sessionId: string;
  onBack: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const TeacherLobbyPage: React.FC<TeacherLobbyPageProps> = ({
  sessionId,
  onBack,
  showToast,
}) => {
  const { accessToken } = useAuth();
  const [session, setSession] = useState<LiveSession | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>('WAITING');
  const [participants, setParticipants] = useState<ParticipantStatus[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const socketRef = useRef<TypedSocketClient | null>(null);

  // Load initial session data from DB
  const loadSession = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchLiveSession(sessionId);
      setSession(data.session);
      setSessionState(data.session.state);
      setParticipants(
        data.session.participants.map((p) => ({
          studentId: p.studentId,
          displayName: p.displayName,
          isOnline: p.isOnline,
        }))
      );
      setActiveCount(data.session.activeParticipantsCount);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to load live session', 'error');
    } finally {
      setLoading(false);
    }
  }, [sessionId, showToast]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  // Generate QR Code when session is loaded
  useEffect(() => {
    if (session && qrCanvasRef.current) {
      const joinUrl = `${window.location.origin}/play?code=${session.roomCode}`;
      QRCode.toCanvas(qrCanvasRef.current, joinUrl, {
        width: 180,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      }).catch((err) => {
        console.error('Failed to render QR Code:', err);
      });
    }
  }, [session]);

  // Connect authenticated WebSocket
  useEffect(() => {
    if (!accessToken || !session) return;

    const socket = createQuizSocket(accessToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      // Join session room as teacher
      socket.emit('session:join', { roomCode: session.roomCode }, (res) => {
        if (!res.success) {
          showToast(res.error || 'Failed to join session socket room', 'error');
        }
      });
    });

    socket.on('session:participant-count', ({ activeParticipants }) => {
      setActiveCount(activeParticipants);
    });

    socket.on('session:participants-list', (data) => {
      setParticipants(data.participants);
    });

    socket.on('session:participant-status', ({ studentId, displayName, isOnline }) => {
      setParticipants((prev) => {
        const index = prev.findIndex((p) => p.studentId === studentId);
        if (index >= 0) {
          const updated = [...prev];
          updated[index] = { studentId, displayName, isOnline };
          return updated;
        }
        return [...prev, { studentId, displayName, isOnline }];
      });
    });

    socket.on('session:started', () => {
      setSessionState('IN_PROGRESS');
      showToast('Live session started!', 'success');
    });

    socket.on('session:paused', () => {
      setSessionState('PAUSED');
      showToast('Live session paused', 'info');
    });

    socket.on('session:resumed', () => {
      setSessionState('IN_PROGRESS');
      showToast('Live session resumed', 'success');
    });

    socket.on('session:ended', () => {
      setSessionState('COMPLETED');
      showToast('Live session ended', 'info');
    });

    socket.on('session:error', (data) => {
      showToast(data.message, 'error');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, session, showToast]);

  const handleStartSession = () => {
    if (!socketRef.current) return;
    setActionLoading(true);
    socketRef.current.emit('session:teacher-start', { sessionId }, (res) => {
      setActionLoading(false);
      if (!res.success) {
        showToast(res.error || 'Failed to start quiz session', 'error');
      }
    });
  };

  const handlePauseSession = () => {
    if (!socketRef.current) return;
    setActionLoading(true);
    socketRef.current.emit('session:pause', { sessionId }, (res) => {
      setActionLoading(false);
      if (!res.success) {
        showToast(res.error || 'Failed to pause session', 'error');
      }
    });
  };

  const handleResumeSession = () => {
    if (!socketRef.current) return;
    setActionLoading(true);
    socketRef.current.emit('session:resume', { sessionId }, (res) => {
      setActionLoading(false);
      if (!res.success) {
        showToast(res.error || 'Failed to resume session', 'error');
      }
    });
  };

  const handleEndSession = () => {
    if (!confirm('Are you sure you want to end this live session? All students will be redirected.')) {
      return;
    }
    if (!socketRef.current) return;
    setActionLoading(true);
    socketRef.current.emit('session:end', { sessionId }, (res) => {
      setActionLoading(false);
      if (!res.success) {
        showToast(res.error || 'Failed to end session', 'error');
      }
    });
  };

  const copyRoomCode = () => {
    if (!session) return;
    navigator.clipboard.writeText(session.roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    showToast(`Room code ${session.roomCode} copied!`, 'info');
  };

  const copyStudentJoinUrl = () => {
    if (!session) return;
    const url = `${window.location.origin}/play?code=${session.roomCode}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    showToast('Direct join link copied!', 'info');
  };

  const openProjectorWindow = () => {
    if (!session) return;
    const projectorUrl = `/projector/${session.id}?token=${encodeURIComponent(session.displayToken)}`;
    window.open(projectorUrl, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-400 font-medium">Connecting to Live Classroom Session...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="text-center py-20 space-y-4">
        <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
        <h2 className="text-2xl font-bold text-white">Live Session Not Found</h2>
        <button
          onClick={onBack}
          className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Top Bar Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-all border border-slate-700"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                {sessionState}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {session.totalQuestions} Questions
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white mt-1">
              {session.quizTitle}
            </h1>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={openProjectorWindow}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 font-semibold transition-all shadow-sm"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open Projector View</span>
          </button>

          {sessionState === 'WAITING' || sessionState === 'CREATED' ? (
            <button
              onClick={handleStartSession}
              disabled={actionLoading || participants.length === 0}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold shadow-lg transition-all ${
                participants.length === 0
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-emerald-500/20 active:scale-95'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{participants.length === 0 ? 'Waiting for Students' : 'Start Quiz'}</span>
            </button>
          ) : sessionState === 'IN_PROGRESS' ? (
            <button
              onClick={handlePauseSession}
              disabled={actionLoading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold transition-all shadow-lg active:scale-95"
            >
              <Pause className="w-5 h-5 fill-current" />
              <span>Pause Quiz</span>
            </button>
          ) : sessionState === 'PAUSED' ? (
            <button
              onClick={handleResumeSession}
              disabled={actionLoading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all shadow-lg active:scale-95"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Resume Quiz</span>
            </button>
          ) : null}

          {sessionState !== 'COMPLETED' && (
            <button
              onClick={handleEndSession}
              disabled={actionLoading}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 font-semibold transition-all"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>End Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Lobby Dashboard Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Room Code & Joining Instructions */}
        <div className="lg:col-span-1 space-y-6">
          {/* Big Room Code Card */}
          <div className="bg-gradient-to-b from-slate-800/90 to-slate-900 border border-slate-700/80 rounded-3xl p-6 text-center space-y-4 shadow-xl">
            <span className="text-xs uppercase font-extrabold tracking-wider text-slate-400">
              Classroom Room Code
            </span>
            <div className="flex items-center justify-center gap-3">
              <span className="font-mono text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-cyan-300 to-indigo-400 tracking-widest">
                {session.roomCode}
              </span>
              <button
                onClick={copyRoomCode}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all border border-slate-700"
                title="Copy Room Code"
              >
                {copiedCode ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>

            <p className="text-sm text-slate-400">
              Students go to <span className="text-white font-semibold">{window.location.host}/play</span> and enter this 6-character code.
            </p>

            <button
              onClick={copyStudentJoinUrl}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-xs font-semibold text-slate-300 hover:text-white border border-slate-700 transition-all flex items-center justify-center gap-2"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Direct Link Copied!' : 'Copy Direct Student Join Link'}</span>
            </button>
          </div>

          {/* QR Code Card */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-3xl p-6 flex flex-col items-center justify-center space-y-4 shadow-lg">
            <span className="text-xs uppercase font-extrabold tracking-wider text-slate-400">
              Fast Mobile Join via QR
            </span>
            <div className="bg-white p-3 rounded-2xl shadow-inner">
              <canvas ref={qrCanvasRef} className="block rounded-lg" />
            </div>
            <p className="text-xs text-slate-400 text-center max-w-[220px]">
              Students can scan this directly using their mobile camera to join instantly.
            </p>
          </div>

          {/* Session Safety Guard */}
          <div className="bg-slate-800/30 border border-slate-800 rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-400 space-y-1">
              <span className="text-white font-bold block">Anti-Cheating Active</span>
              Question text and answer choices will strictly remain on the classroom projector screen. Student mobile phones will display 4 fast color-only buttons.
            </div>
          </div>
        </div>

        {/* Right Column: Real-Time Live Participants Grid */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 space-y-6 shadow-xl">
            {/* Participant Counters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-700/60 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Live Classroom Students</h3>
                  <p className="text-xs text-slate-400">
                    Max capacity: {session.settings.maxParticipants} students
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="text-2xl font-black text-emerald-400">{activeCount}</span>
                  <span className="text-xs text-slate-400 block font-medium">Connected</span>
                </div>
                <div className="h-8 w-px bg-slate-700" />
                <div className="text-right">
                  <span className="text-2xl font-black text-white">{participants.length}</span>
                  <span className="text-xs text-slate-400 block font-medium">Total Joined</span>
                </div>
              </div>
            </div>

            {/* Students List or Empty State */}
            {participants.length === 0 ? (
              <div className="py-20 text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-500 mx-auto animate-pulse">
                  <Users className="w-8 h-8" />
                </div>
                <h4 className="text-lg font-bold text-white">No Students Joined Yet</h4>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Share the room code <span className="font-mono font-bold text-emerald-400">{session.roomCode}</span> with your students or display the projector screen.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-[440px] overflow-y-auto pr-1">
                {participants.map((p) => (
                  <div
                    key={p.studentId}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                      p.isOnline
                        ? 'bg-slate-800/70 border-slate-700 hover:border-slate-600'
                        : 'bg-slate-800/30 border-slate-800 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs uppercase ${
                          p.isOnline
                            ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {p.displayName.charAt(0)}
                      </div>
                      <span className="text-sm font-semibold text-white truncate">
                        {p.displayName}
                      </span>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5" title={p.isOnline ? 'Online' : 'Disconnected'}>
                      {p.isOnline ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                          <Wifi className="w-4 h-4 text-emerald-400" />
                        </>
                      ) : (
                        <WifiOff className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
