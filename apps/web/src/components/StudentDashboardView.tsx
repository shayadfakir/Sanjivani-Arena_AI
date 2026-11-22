import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchStudentDashboard,
  fetchStudentHistory,
  fetchStudentSessionDetail,
} from '../api/analytics';
import type {
  StudentDashboardStats,
  StudentQuizSessionDetail,
} from '@classquiz/shared';
import {
  Zap,
  Trophy,
  History,
  Search,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  X,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

interface StudentDashboardViewProps {
  onJoinQuiz: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const StudentDashboardView: React.FC<StudentDashboardViewProps> = ({
  onJoinQuiz,
  showToast,
}) => {
  const [stats, setStats] = useState<StudentDashboardStats | null>(null);
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Review Modal State
  const [reviewSessionId, setReviewSessionId] = useState<string | null>(null);
  const [reviewDetail, setReviewDetail] = useState<StudentQuizSessionDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // 1. Load Overview Stats
  const loadStats = useCallback(async () => {
    try {
      const data = await fetchStudentDashboard();
      setStats(data);
    } catch (err: any) {
      showToast(err.message || 'Failed to load your student statistics', 'error');
    }
  }, [showToast]);

  // 2. Load History
  const loadHistory = useCallback(
    async (page = 1) => {
      try {
        setLoadingHistory(true);
        const data = await fetchStudentHistory({
          page,
          limit: 10,
          search: search || undefined,
        });
        setHistoryItems(data.items);
        setPagination(data.pagination);
      } catch (err: any) {
        showToast(err.message || 'Failed to load quiz history', 'error');
      } finally {
        setLoadingHistory(false);
      }
    },
    [search, showToast]
  );

  useEffect(() => {
    async function init() {
      setLoading(true);
      await Promise.all([loadStats(), loadHistory(1)]);
      setLoading(false);
    }
    init();
  }, [loadStats, loadHistory]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadHistory(1);
  };

  const handleOpenReview = async (sessionId: string) => {
    try {
      setReviewSessionId(sessionId);
      setLoadingDetail(true);
      const detail = await fetchStudentSessionDetail(sessionId);
      setReviewDetail(detail);
    } catch (err: any) {
      showToast(err.message || 'Failed to load quiz details', 'error');
      setReviewSessionId(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-4">
        <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-slate-400 font-medium">Loading your student dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-xl">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Student Performance Hub</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            My Learning Journey
          </h2>
          <p className="text-slate-400 text-sm max-w-xl">
            Track your points, badges, accuracy, and podium finishes from live classroom quiz sessions.
          </p>
        </div>

        <button
          onClick={onJoinQuiz}
          className="px-6 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 text-slate-950 font-black text-base transition-all shadow-xl shadow-emerald-500/20 active:scale-95 flex items-center justify-center gap-2 shrink-0"
        >
          <Zap className="w-5 h-5 fill-current" />
          <span>Join Live Quiz</span>
        </button>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-xs text-slate-400 font-semibold uppercase">Quizzes</p>
          <p className="text-2xl font-black text-white mt-2">{stats?.totalQuizzes || 0}</p>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-xs text-slate-400 font-semibold uppercase">Total Points</p>
          <p className="text-2xl font-black text-emerald-400 mt-2 font-mono">
            {stats?.totalPoints || 0}
          </p>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-xs text-slate-400 font-semibold uppercase">Total Coins</p>
          <p className="text-2xl font-black text-amber-400 mt-2 font-mono">
            +{stats?.totalCoins || 0}
          </p>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-xs text-slate-400 font-semibold uppercase">Avg Accuracy</p>
          <p className="text-2xl font-black text-cyan-400 mt-2">
            {stats?.averageAccuracy || 0}%
          </p>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-xs text-slate-400 font-semibold uppercase">Best Score</p>
          <p className="text-2xl font-black text-white mt-2 font-mono">{stats?.bestScore || 0}</p>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col justify-between">
          <p className="text-xs text-slate-400 font-semibold uppercase">Best Rank</p>
          <p className="text-2xl font-black text-amber-400 mt-2 font-mono">
            {stats?.bestRank ? `#${stats.bestRank}` : '—'}
          </p>
        </div>
      </div>

      {/* Performance Trends Chart */}
      {stats && stats.performanceTrends.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <span>Recent Accuracy & Score Progression</span>
          </h3>

          <div className="h-44 flex items-end gap-3 pt-6 pb-2 px-4 bg-slate-950/40 rounded-2xl border border-slate-800/60">
            {stats.performanceTrends.map((t, idx) => {
              const heightPct = Math.max(15, Math.min(100, t.accuracyPercentage));
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-mono font-bold text-slate-300">
                    {t.score}pts ({t.accuracyPercentage}%)
                  </div>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className="w-full max-w-[48px] rounded-t-xl bg-gradient-to-t from-emerald-600 to-cyan-400 group-hover:from-emerald-500 group-hover:to-cyan-300 transition-all shadow-lg shadow-emerald-500/10"
                  />
                  <span className="text-[10px] font-mono text-slate-500 truncate max-w-[60px]">
                    {new Date(t.date).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quiz History Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-400" />
              <span>Completed Quiz History</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Review questions and examine your points breakdown.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search quiz title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors"
            >
              Filter
            </button>
          </form>
        </div>

        {loadingHistory ? (
          <div className="py-16 text-center space-y-2">
            <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-400">Loading history records...</p>
          </div>
        ) : historyItems.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
              <Trophy className="w-7 h-7" />
            </div>
            <h4 className="text-lg font-bold text-white">No Quizzes Completed Yet</h4>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              You haven't participated in any live quizzes yet. Enter the 6-character room PIN on the projector screen to join your first live classroom game!
            </p>
            <button
              onClick={onJoinQuiz}
              className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-emerald-500/20 inline-flex items-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>Join a Live Quiz</span>
            </button>
          </div>
        ) : (
          <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-900/60">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-800/60 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Room PIN</th>
                    <th className="py-3 px-4">Quiz Title</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-center">Rank</th>
                    <th className="py-3 px-4 text-right">Points</th>
                    <th className="py-3 px-4 text-right">Coins</th>
                    <th className="py-3 px-4 text-center">Accuracy</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {historyItems.map((item) => (
                    <tr key={item.sessionId} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">{item.roomCode}</td>
                      <td className="py-3.5 px-4 font-bold text-white max-w-xs truncate">{item.quizTitle}</td>
                      <td className="py-3.5 px-4 text-slate-400 text-xs">
                        {new Date(item.endedAt).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-mono font-black text-white">
                          #{item.rank} / {item.totalParticipants}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                        {item.points}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-amber-400">+{item.coins}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            item.accuracyPercentage >= 75
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : item.accuracyPercentage >= 40
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {item.accuracyPercentage}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleOpenReview(item.sessionId)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold border border-indigo-500/20 transition-colors inline-flex items-center gap-1"
                        >
                          <span>Review</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className="p-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>
                  Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={pagination.page <= 1}
                    onClick={() => loadHistory(pagination.page - 1)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => loadHistory(pagination.page + 1)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Question Review Modal */}
      {reviewSessionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/60 shrink-0">
              <div>
                <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                  PIN: {reviewDetail?.roomCode || '...'}
                </span>
                <h3 className="text-xl font-black text-white mt-1">
                  {reviewDetail?.quizTitle || 'Quiz Review'}
                </h3>
              </div>
              <button
                onClick={() => setReviewSessionId(null)}
                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingDetail ? (
                <div className="py-20 text-center space-y-2">
                  <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-slate-400">Loading your questions...</p>
                </div>
              ) : (
                reviewDetail?.questions.map((q) => (
                  <div
                    key={q.questionIndex}
                    className={`p-4 rounded-2xl border ${
                      q.isCorrect
                        ? 'bg-emerald-950/10 border-emerald-500/30'
                        : 'bg-rose-950/10 border-rose-500/30'
                    } space-y-2.5`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-slate-400">
                        Question {q.questionNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            q.isCorrect
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {q.isCorrect ? 'Correct (+ ' + q.pointsEarned + ' pts)' : 'Incorrect (0 pts)'}
                        </span>
                        {q.speedBonus > 0 && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300">
                            +{q.speedBonus} speed
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-base font-bold text-white">{q.questionText}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                        <span className="text-slate-400 block mb-0.5">Your Submitted Answer:</span>
                        <span
                          className={`font-semibold ${
                            q.isCorrect ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {q.submittedColor ? `[${q.submittedColor}] ${q.submittedText || ''}` : 'No Answer'}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                        <span className="text-slate-400 block mb-0.5">Correct Answer:</span>
                        <span className="font-semibold text-emerald-400">
                          [{q.correctColor}] {q.correctText}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-slate-800 bg-slate-900/60 flex justify-end shrink-0">
              <button
                onClick={() => setReviewSessionId(null)}
                className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
