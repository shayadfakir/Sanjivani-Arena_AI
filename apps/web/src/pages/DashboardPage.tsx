import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchQuizzes,
  deleteQuiz,
  duplicateQuiz,
  scheduleQuiz as apiScheduleQuiz,
  cancelSchedule as apiCancelSchedule,
} from '../api/quiz';
import type { QuizSummary } from '@classquiz/shared';
import { ConfirmModal } from '../components/ConfirmModal';
import { ScheduleModal } from '../components/ScheduleModal';
import {
  Search,
  Plus,
  Calendar,
  Clock,
  Copy,
  Trash2,
  Edit3,
  Layers,
  Sparkles,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';

interface DashboardPageProps {
  onCreateQuiz: () => void;
  onEditQuiz: (quizId: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onCreateQuiz,
  onEditQuiz,
  showToast,
}) => {
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published' | 'scheduled'>('all');
  const [sortBy, setSortBy] = useState<'createdAt' | 'title' | 'updatedAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Modal states
  const [quizToDelete, setQuizToDelete] = useState<QuizSummary | null>(null);
  const [quizToSchedule, setQuizToSchedule] = useState<QuizSummary | null>(null);

  const loadQuizzes = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchQuizzes({
        search: searchTerm,
        status: statusFilter,
        sortBy,
        sortOrder,
        limit: 50,
      });
      setQuizzes(data.quizzes);
    } catch (err: any) {
      showToast(err.message || 'Failed to load quizzes', 'error');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter, sortBy, sortOrder, showToast]);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const handleDelete = async () => {
    if (!quizToDelete) return;
    try {
      await deleteQuiz(quizToDelete.id);
      showToast(`Quiz "${quizToDelete.title}" deleted successfully`, 'success');
      setQuizToDelete(null);
      loadQuizzes();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete quiz', 'error');
    }
  };

  const handleDuplicate = async (quiz: QuizSummary) => {
    try {
      const data = await duplicateQuiz(quiz.id);
      showToast(`Duplicated as "${data.quiz.title}"`, 'success');
      loadQuizzes();
    } catch (err: any) {
      showToast(err.message || 'Failed to duplicate quiz', 'error');
    }
  };

  const handleScheduleSubmit = async (scheduledAt: string, timezone: string) => {
    if (!quizToSchedule) return;
    try {
      await apiScheduleQuiz(quizToSchedule.id, { scheduledAt, timezone });
      showToast(`Quiz "${quizToSchedule.title}" scheduled successfully`, 'success');
      setQuizToSchedule(null);
      loadQuizzes();
    } catch (err: any) {
      showToast(err.message || 'Failed to schedule quiz', 'error');
      throw err;
    }
  };

  const handleCancelSchedule = async (quiz: QuizSummary) => {
    try {
      await apiCancelSchedule(quiz.id);
      showToast(`Schedule cancelled for "${quiz.title}"`, 'info');
      loadQuizzes();
    } catch (err: any) {
      showToast(err.message || 'Failed to cancel schedule', 'error');
    }
  };

  // Stats calculation
  const totalCount = quizzes.length;
  const publishedCount = quizzes.filter((q) => q.status === 'published').length;
  const scheduledCount = quizzes.filter((q) => q.status === 'scheduled').length;
  const draftCount = quizzes.filter((q) => q.status === 'draft').length;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header with Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-white tracking-tight flex items-center gap-2">
            <span>Teacher Dashboard</span>
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Manage your classroom quizzes, set question timers, and schedule live sessions.
          </p>
        </div>

        <button
          onClick={onCreateQuiz}
          className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold px-5 py-3 rounded-2xl text-sm transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          <span>Create New Quiz</span>
        </button>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">All Quizzes</p>
            <p className="text-2xl font-black text-white">{totalCount}</p>
          </div>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Published</p>
            <p className="text-2xl font-black text-white">{publishedCount}</p>
          </div>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Scheduled</p>
            <p className="text-2xl font-black text-white">{scheduledCount}</p>
          </div>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Drafts</p>
            <p className="text-2xl font-black text-white">{draftCount}</p>
          </div>
        </div>
      </div>

      {/* Search, Filter, Sort Controls */}
      <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4 flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search quizzes by title or subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700 w-full md:w-auto overflow-x-auto">
          {(['all', 'draft', 'published', 'scheduled'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                statusFilter === tab
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Sort Controls */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <span className="text-xs text-slate-400 font-medium">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="createdAt">Date Created</option>
            <option value="title">Title</option>
            <option value="updatedAt">Last Updated</option>
          </select>
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-300 hover:text-white"
            title="Toggle sort direction"
          >
            {sortOrder === 'desc' ? '↓ Desc' : '↑ Asc'}
          </button>
        </div>
      </div>

      {/* Quiz Cards Grid / Loading / Empty State */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-slate-800/30 border border-slate-800 rounded-2xl p-6 space-y-4 animate-pulse">
              <div className="h-5 bg-slate-700/50 rounded w-2/3" />
              <div className="h-4 bg-slate-800 rounded w-1/3" />
              <div className="h-16 bg-slate-800/80 rounded" />
              <div className="h-8 bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="bg-slate-800/20 border border-dashed border-slate-800 rounded-3xl p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-800/80 text-slate-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">No quizzes found</h3>
            <p className="text-sm text-slate-400 max-w-sm mx-auto">
              {searchTerm || statusFilter !== 'all'
                ? 'Try adjusting your search terms or filters.'
                : 'Get started by creating your first interactive classroom quiz.'}
            </p>
          </div>
          <button
            onClick={onCreateQuiz}
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>Create Quiz</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="bg-slate-800/40 border border-slate-700/60 hover:border-slate-600 rounded-2xl p-6 flex flex-col justify-between transition-all hover:shadow-xl group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20">
                    {quiz.subject || 'General'}
                  </span>
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border ${
                      quiz.status === 'published'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : quiz.status === 'scheduled'
                        ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    }`}
                  >
                    {quiz.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-white group-hover:text-emerald-400 transition-colors line-clamp-1">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                    {quiz.description || 'No description provided.'}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-400 pt-2 border-t border-slate-800">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-emerald-400" />
                    <strong>{quiz.questionCount}</strong> questions
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <strong>{quiz.totalDurationSeconds}s</strong> total
                  </span>
                </div>

                {quiz.status === 'scheduled' && quiz.scheduledAt && (
                  <div className="bg-purple-950/40 border border-purple-500/30 rounded-xl p-2.5 flex items-center justify-between text-xs text-purple-200">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-purple-400" />
                      <span>
                        {new Date(quiz.scheduledAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <button
                      onClick={() => handleCancelSchedule(quiz)}
                      className="text-[10px] text-purple-300 hover:text-white underline"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="flex items-center justify-between gap-2 pt-5 mt-4 border-t border-slate-800/80">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onEditQuiz(quiz.id)}
                    title="Edit Quiz"
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleDuplicate(quiz)}
                    title="Duplicate Quiz"
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setQuizToSchedule(quiz)}
                    title="Schedule Quiz"
                    className="p-2 text-slate-400 hover:text-purple-400 hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setQuizToDelete(quiz)}
                    title="Delete Quiz"
                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-xl transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => onEditQuiz(quiz.id)}
                  className="px-3.5 py-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <span>Build / Launch</span>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation & Schedule Modals */}
      <ConfirmModal
        isOpen={!!quizToDelete}
        title="Delete Quiz"
        message={`Are you sure you want to permanently delete "${quizToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Quiz"
        isDestructive={true}
        onConfirm={handleDelete}
        onCancel={() => setQuizToDelete(null)}
      />

      {quizToSchedule && (
        <ScheduleModal
          isOpen={!!quizToSchedule}
          quizTitle={quizToSchedule.title}
          initialDateTime={quizToSchedule.scheduledAt}
          onSchedule={handleScheduleSubmit}
          onClose={() => setQuizToSchedule(null)}
        />
      )}
    </div>
  );
};
