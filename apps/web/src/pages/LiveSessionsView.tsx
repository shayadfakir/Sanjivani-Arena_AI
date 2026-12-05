import React, { useState, useEffect } from 'react';
import {
  Radio,
  Play,
  Tv,
  QrCode,
  Copy,
  Users,
  CheckCircle2,
  XCircle,
  Layers,
} from 'lucide-react';
import { fetchTeacherSessions, cancelLiveSession } from '../api/session';
import type { ViewType } from '../components/Sidebar';

interface LiveSessionsViewProps {
  onNavigate: (view: ViewType) => void;
  onOpenLobby: (sessionId: string) => void;
  onOpenProjector: (sessionId: string, token?: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const LiveSessionsView: React.FC<LiveSessionsViewProps> = ({
  onNavigate,
  onOpenLobby,
  onOpenProjector,
  showToast,
}) => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [qrModalSession, setQrModalSession] = useState<any | null>(null);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const res = await fetchTeacherSessions(statusFilter === 'all' ? undefined : statusFilter);
      setSessions(res.sessions || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load live sessions', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [statusFilter]);

  const handleCopyInvite = (roomCode: string) => {
    const inviteUrl = `${window.location.origin}/play?code=${roomCode}`;
    navigator.clipboard.writeText(inviteUrl);
    showToast(`Invitation copied to clipboard: ${inviteUrl}`, 'success');
  };

  const handleCancelSession = async (sessionId: string) => {
    try {
      await cancelLiveSession(sessionId);
      showToast('Session ended successfully', 'info');
      loadSessions();
    } catch (err: any) {
      showToast(err.message || 'Failed to end session', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
            <Radio className="w-6 h-6 text-teal-400" />
            <span>Live Classroom Sessions</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Monitor active rooms, control projector displays, and inspect past classroom sessions.
          </p>
        </div>

        <button
          onClick={() => onNavigate('my-quizzes')}
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shadow-sm flex items-center gap-2 active:scale-95"
        >
          <Play className="w-4 h-4 fill-white" />
          <span>Launch New Live Quiz</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#111827] border border-white/[0.07] w-fit">
        {(['all', 'active', 'completed'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setStatusFilter(tab)}
            className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all ${
              statusFilter === tab
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Sessions Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-60 rounded-2xl bg-[#111827]/60 border border-white/[0.07] animate-pulse" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-2xl p-12 bg-[#111827] border border-white/[0.07] text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto shadow-sm">
            <Radio className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No Live Sessions Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {statusFilter === 'active'
              ? 'No active sessions currently running. Start a quiz from your quizzes page!'
              : 'You have not conducted any live classroom sessions yet.'}
          </p>
          <button
            onClick={() => onNavigate('my-quizzes')}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm"
          >
            Go to My Quizzes
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {sessions.map((sess) => {
            const isActive = sess.state !== 'COMPLETED' && sess.state !== 'CANCELLED';

            return (
              <div
                key={sess.id}
                className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all flex flex-col justify-between"
              >
                <div
                  className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent ${
                    isActive ? 'via-blue-500/70' : 'via-slate-600/50'
                  } to-transparent`}
                />
                <div>
                  {/* Top Bar with Room PIN & Status */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">PIN:</span>
                      <span className="px-3 py-1 rounded-lg bg-white/[0.05] text-sm font-mono font-extrabold text-blue-300 tracking-wider border border-white/[0.09]">
                        {sess.roomCode}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        isActive
                          ? 'bg-teal-500/10 text-teal-300 border-teal-500/25'
                          : 'bg-white/[0.04] text-slate-400 border-white/[0.08]'
                      }`}
                    >
                      {sess.state}
                    </span>
                  </div>

                  {/* Title & Subject */}
                  <h3 className="text-base font-bold text-white mb-1 line-clamp-1">{sess.quizTitle}</h3>
                  <div className="text-xs text-slate-400 font-medium mb-4">{sess.subject}</div>

                  {/* Telemetry Stats */}
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-white/[0.025] border border-white/[0.05] mb-4 text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Users className="w-4 h-4 text-blue-400" />
                      <span>{sess.participantCount} Students</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300">
                      <Layers className="w-4 h-4 text-amber-400" />
                      <span>Q {sess.currentQuestionIndex + 1} / {sess.totalQuestions}</span>
                    </div>
                  </div>
                </div>

                {/* Session Actions */}
                <div className="space-y-2 pt-2.5 border-t border-white/[0.06]">
                  {isActive ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => onOpenLobby(sess.id)}
                        className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Teacher Lobby</span>
                      </button>

                      <button
                        onClick={() => onOpenProjector(sess.id, sess.displayToken)}
                        className="py-2.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/[0.09] text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                      >
                        <Tv className="w-3.5 h-3.5" />
                        <span>Projector View</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => onNavigate('reports')}
                      className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-blue-500/15 text-blue-300 text-xs font-semibold border border-white/[0.08] flex items-center justify-center gap-1.5 transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>View Session Report</span>
                    </button>
                  )}

                  {/* Secondary Quick Action Tools */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => setQrModalSession(sess)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-slate-300 hover:text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR Code</span>
                    </button>

                    <button
                      onClick={() => handleCopyInvite(sess.roomCode)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-white/[0.04] hover:bg-teal-500/15 border border-white/[0.07] hover:border-teal-500/30 text-teal-300 hover:text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Student Link</span>
                    </button>

                    {isActive && (
                      <button
                        onClick={() => handleCancelSession(sess.id)}
                        title="End Session"
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.07] text-slate-400 hover:text-rose-400 transition-colors"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* QR Code Join Modal */}
      {qrModalSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#111827] border border-white/[0.1] p-6 text-center space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">Join Room: {qrModalSession.roomCode}</h3>
            <p className="text-xs text-slate-400">Students scan to join on their smartphone</p>
            <div className="p-4 bg-white rounded-2xl w-fit mx-auto shadow-inner">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                  `${window.location.origin}/play?code=${qrModalSession.roomCode}`
                )}`}
                alt="Room QR Code"
                className="w-44 h-44"
              />
            </div>
            <div className="text-xs font-mono font-bold text-blue-300 tracking-widest">
              ROOM CODE: {qrModalSession.roomCode}
            </div>
            <button
              onClick={() => setQrModalSession(null)}
              className="w-full py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
