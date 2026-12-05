import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  Play,
  Edit3,
  Copy,
  Trash2,
  Calendar,
  Clock,
  BookOpen,
  Eye,
  Layers,
} from 'lucide-react';
import {
  fetchQuizzes,
  fetchQuiz,
  deleteQuiz,
  duplicateQuiz,
  scheduleQuiz as apiScheduleQuiz,
  cancelSchedule as apiCancelSchedule,
} from '../api/quiz';
import { createLiveSession } from '../api/session';
import type { Quiz, QuizSummary } from '@classquiz/shared';
import { ConfirmModal } from '../components/ConfirmModal';
import { ScheduleModal } from '../components/ScheduleModal';

interface MyQuizzesViewProps {
  initialSearchTerm?: string;
  onNavigate?: (view: any) => void;
  onCreateQuiz: () => void;
  onEditQuiz: (quizId: string) => void;
  onStartSession: (sessionId: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const MyQuizzesView: React.FC<MyQuizzesViewProps> = ({
  initialSearchTerm,
  onNavigate,
  onCreateQuiz,
  onEditQuiz,
  onStartSession,
  showToast,
}) => {
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published' | 'scheduled'>('all');
  const [sortBy, setSortBy] = useState<'createdAt' | 'title' | 'updatedAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Sync when initial search term changes from global search
  useEffect(() => {
    if (initialSearchTerm !== undefined) {
      setSearchTerm(initialSearchTerm);
    }
  }, [initialSearchTerm]);

  // Modals
  const [quizToDelete, setQuizToDelete] = useState<QuizSummary | null>(null);
  const [quizToSchedule, setQuizToSchedule] = useState<QuizSummary | null>(null);
  const [previewQuiz, setPreviewQuiz] = useState<QuizSummary | null>(null);
  const [previewDetail, setPreviewDetail] = useState<Quiz | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const handleOpenPreview = async (quiz: QuizSummary) => {
    setPreviewQuiz(quiz);
    setPreviewDetail(null);
    try {
      setPreviewLoading(true);
      const res = await fetchQuiz(quiz.id);
      setPreviewDetail(res.quiz);
    } catch (err: any) {
      showToast(err.message || 'Failed to load full questions', 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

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
      showToast(`Quiz "${quizToDelete.title}" deleted`, 'success');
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
      showToast(`Quiz scheduled for ${new Date(scheduledAt).toLocaleString()}`, 'success');
      setQuizToSchedule(null);
      loadQuizzes();
    } catch (err: any) {
      showToast(err.message || 'Failed to schedule quiz', 'error');
    }
  };

  const handleCancelSchedule = async (quiz: QuizSummary) => {
    try {
      await apiCancelSchedule(quiz.id);
      showToast('Scheduled quiz reverted to draft', 'info');
      loadQuizzes();
    } catch (err: any) {
      showToast(err.message || 'Failed to cancel schedule', 'error');
    }
  };

  const handleStartLive = async (quiz: QuizSummary) => {
    try {
      showToast(`Launching live room for "${quiz.title}"...`, 'info');
      const res = await createLiveSession(quiz.id);
      onStartSession(res.session.id);
    } catch (err: any) {
      showToast(err.message || 'Failed to start live session', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-rose-400" />
            <span>My Quizzes</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage your quizzes, schedule classroom sessions, and launch live games.
          </p>
        </div>

        <button
          onClick={onCreateQuiz}
          className="px-5 py-2.5 rounded-xl bg-[#9F1239] hover:bg-[#881337] text-white text-xs font-bold transition-colors shadow-sm flex items-center gap-2 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Quiz</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 p-4 rounded-2xl bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, subject, or description..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/70 transition-all"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0B1120] border border-white/[0.07] overflow-x-auto">
          {(['all', 'published', 'draft', 'scheduled'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Sort Select */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-blue-500/70"
          >
            <option value="createdAt">Date Created</option>
            <option value="title">Title (A-Z)</option>
            <option value="updatedAt">Last Updated</option>
          </select>
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="px-2.5 py-1.5 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white hover:border-blue-500/60 transition-colors"
          >
            {sortOrder === 'desc' ? '↓ Desc' : '↑ Asc'}
          </button>
        </div>
      </div>

      {/* Quizzes Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-[#111827]/60 border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-3xl p-12 bg-[#111827] border border-slate-800 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-slate-800 flex items-center justify-center text-[#FB7185] mx-auto shadow-sm">
            <BookOpen className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No Quizzes Found</h3>
          <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
            {searchTerm || statusFilter !== 'all'
              ? 'No quizzes match your filter parameters. Try clearing your search.'
              : 'You have not created any quizzes yet. Build your first interactive classroom quiz now!'}
          </p>
          <button
            onClick={() => (onNavigate ? onNavigate('builder') : onCreateQuiz())}
            className="px-6 py-2.5 rounded-xl bg-[#9F1239] hover:bg-[#881337] text-white text-xs font-bold shadow-sm transition-colors"
          >
            Create Your First Quiz
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {quizzes.map((quiz) => {
            const statusBadgeColors = {
              published: 'bg-teal-500/10 text-teal-300 border-teal-500/25',
              draft: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
              scheduled: 'bg-blue-500/10 text-blue-300 border-blue-500/25',
            };

            const topAccent = {
              published: 'via-teal-500/70',
              draft: 'via-amber-500/70',
              scheduled: 'via-blue-500/70',
            };

            return (
              <div
                key={quiz.id}
                className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all flex flex-col justify-between group"
              >
                <div
                  className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent ${
                    topAccent[quiz.status] || topAccent.draft
                  } to-transparent`}
                />
                <div>
                  {/* Top Tags & Status */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-0.5 rounded-md bg-white/[0.05] text-[11px] font-semibold text-slate-300 border border-white/[0.08]">
                      {quiz.subject || 'General'}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        statusBadgeColors[quiz.status] || statusBadgeColors.draft
                      }`}
                    >
                      {quiz.status}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-base font-bold text-white group-hover:text-blue-300 transition-colors line-clamp-1 mb-1">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-4">
                    {quiz.description || 'No description provided.'}
                  </p>

                  {/* Metadata Chips */}
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 border-t border-white/[0.06] pt-3 mb-4">
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-400" />
                      <span>{quiz.questionCount} Questions</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>{quiz.totalDurationSeconds || 60}s Total</span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2.5 border-t border-white/[0.06]">
                  {/* Primary Start Live Quiz Button */}
                  <button
                    onClick={() => handleStartLive(quiz)}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 active:scale-95 transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Start Live Quiz</span>
                  </button>

                  {/* Secondary Icon Actions */}
                  <div className="grid grid-cols-5 gap-1.5">
                    <button
                      onClick={() => onEditQuiz(quiz.id)}
                      title="Edit Quiz"
                      className="p-2 rounded-lg bg-white/[0.04] hover:bg-blue-500/15 border border-white/[0.06] text-slate-400 hover:text-blue-300 flex items-center justify-center transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDuplicate(quiz)}
                      title="Duplicate Quiz"
                      className="p-2 rounded-lg bg-white/[0.04] hover:bg-blue-500/15 border border-white/[0.06] text-slate-400 hover:text-blue-300 flex items-center justify-center transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {quiz.status === 'scheduled' ? (
                      <button
                        onClick={() => handleCancelSchedule(quiz)}
                        title="Cancel Schedule"
                        className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 flex items-center justify-center transition-colors"
                      >
                        <Clock className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setQuizToSchedule(quiz)}
                        title="Schedule Broadcast"
                        className="p-2 rounded-lg bg-white/[0.04] hover:bg-teal-500/15 border border-white/[0.06] text-slate-400 hover:text-teal-300 flex items-center justify-center transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenPreview(quiz)}
                      title="Preview Quiz"
                      className="p-2 rounded-lg bg-white/[0.04] hover:bg-amber-500/15 border border-white/[0.06] text-slate-400 hover:text-amber-300 flex items-center justify-center transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setQuizToDelete(quiz)}
                      title="Delete Quiz"
                      className="p-2 rounded-lg bg-white/[0.04] hover:bg-rose-500/15 border border-white/[0.06] text-slate-400 hover:text-rose-400 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {quizToDelete && (
        <ConfirmModal
          isOpen={true}
          title="Delete Quiz"
          message={`Are you sure you want to permanently delete "${quizToDelete.title}"? This cannot be undone.`}
          confirmLabel="Delete Quiz"
          isDestructive={true}
          onConfirm={handleDelete}
          onCancel={() => setQuizToDelete(null)}
        />
      )}

      {/* Schedule Modal */}
      {quizToSchedule && (
        <ScheduleModal
          isOpen={true}
          quizTitle={quizToSchedule.title}
          onSchedule={handleScheduleSubmit}
          onClose={() => setQuizToSchedule(null)}
        />
      )}

      {/* Preview Modal */}
      {previewQuiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-[#111827] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#FB7185]" />
                <span>Quiz Preview: {previewQuiz.title}</span>
              </h3>
              <button
                onClick={() => {
                  setPreviewQuiz(null);
                  setPreviewDetail(null);
                }}
                className="text-xs text-[#64748B] hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="overflow-y-auto space-y-4 pr-1 text-xs text-[#94A3B8]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0B1120] p-3 rounded-xl border border-slate-800">
                <div>
                  <span className="text-[10px] uppercase text-[#64748B] block">Subject</span>
                  <strong className="text-white">{previewQuiz.subject || 'General'}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#64748B] block">Questions</span>
                  <strong className="text-white">{previewQuiz.questionCount}</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#64748B] block">Duration</span>
                  <strong className="text-white">{previewQuiz.totalDurationSeconds || 60}s</strong>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#64748B] block">Status</span>
                  <strong className="text-teal-300 uppercase">{previewQuiz.status}</strong>
                </div>
              </div>

              {previewQuiz.description && (
                <div>
                  <strong className="text-white">Description: </strong>
                  {previewQuiz.description}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Questions & Answer Key</h4>
                {previewLoading ? (
                  <div className="py-6 text-center text-[#64748B]">Loading questions from database...</div>
                ) : previewDetail?.questions && previewDetail.questions.length > 0 ? (
                  previewDetail.questions.map((q, idx) => (
                    <div key={q.id || idx} className="p-3 rounded-xl bg-[#0B1120] border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">
                          Q{idx + 1}. {q.text}
                        </span>
                        <span className="text-[10px] font-mono text-amber-400 shrink-0">{q.durationSeconds}s</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {q.options.map((opt) => {
                          const isCorrect = opt.id === q.correctOptionId;
                          return (
                            <div
                              key={opt.id}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${
                                isCorrect
                                  ? 'bg-teal-500/15 border-teal-500/40 text-teal-300 font-bold'
                                  : 'bg-white/[0.04] border-white/[0.08] text-slate-400'
                              }`}
                            >
                              {opt.text} {isCorrect ? '✓' : ''}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-[#64748B] italic">No questions added yet.</div>
                )}
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-3 border-t border-slate-800 shrink-0">
              <button
                onClick={() => {
                  const qId = previewQuiz.id;
                  setPreviewQuiz(null);
                  setPreviewDetail(null);
                  onEditQuiz(qId);
                }}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-white text-xs font-bold transition-colors"
              >
                Edit Questions
              </button>
              <button
                onClick={() => {
                  const q = previewQuiz;
                  setPreviewQuiz(null);
                  setPreviewDetail(null);
                  handleStartLive(q);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors"
              >
                Launch Live Room Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
