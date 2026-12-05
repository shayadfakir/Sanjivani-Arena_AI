import React, { useState, useEffect } from 'react';
import {
  fetchQuiz,
  createQuiz,
  updateQuiz,
} from '../api/quiz';
import type { Question, QuestionOption, QuizSettings } from '@classquiz/shared';
import { COLOR_CONFIGS, AnswerColor } from '@classquiz/shared';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Clock,
  Settings,
  Eye,
  Tv,
  Smartphone,
  Sparkles,
  Info,
} from 'lucide-react';

interface QuizBuilderPageProps {
  quizId?: string | null;
  onBack: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_QUESTION: Question = {
  id: 'q_1',
  order: 0,
  text: '',
  durationSeconds: 30,
  options: [
    { id: 'opt_1', text: '' },
    { id: 'opt_2', text: '' },
    { id: 'opt_3', text: '' },
    { id: 'opt_4', text: '' },
  ],
  correctOptionId: 'opt_1',
  explanation: '',
};

export const QuizBuilderPage: React.FC<QuizBuilderPageProps> = ({
  quizId,
  onBack,
  showToast,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState<boolean>(!!quizId);
  const [saving, setSaving] = useState<boolean>(false);

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('General');
  const [instructions, setInstructions] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');

  // Step 2: Questions
  const [questions, setQuestions] = useState<Question[]>([DEFAULT_QUESTION]);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState<number>(0);

  // Step 3: Settings
  const [settings, setSettings] = useState<QuizSettings>({
    defaultDurationSeconds: 30,
    randomizeQuestions: false,
    randomizeAnswers: false,
    showLeaderboard: true,
    showQuestionsOnStudentDevice: false,
    leaderboardDurationSeconds: 6,
    maxParticipants: 60,
  });

  // Step 4: Preview tab
  const [previewMode, setPreviewMode] = useState<'projector' | 'mobile'>('projector');
  const [previewSelectedOption, setPreviewSelectedOption] = useState<string | null>(null);

  // Load existing quiz for edit
  useEffect(() => {
    if (!quizId) return;

    fetchQuiz(quizId)
      .then(({ quiz }) => {
        setTitle(quiz.title);
        setDescription(quiz.description || '');
        setSubject(quiz.subject || 'General');
        setInstructions(quiz.instructions || '');
        setCoverImageUrl(quiz.coverImageUrl || '');
        if (quiz.questions && quiz.questions.length > 0) {
          setQuestions(quiz.questions);
        }
        if (quiz.settings) {
          setSettings({
            ...quiz.settings,
            showQuestionsOnStudentDevice: Boolean(quiz.settings.showQuestionsOnStudentDevice),
          });
        }
      })
      .catch((err) => {
        showToast(err.message || 'Failed to load quiz', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [quizId, showToast]);

  // Question Management Functions
  const addQuestion = () => {
    const newId = `q_${Date.now()}`;
    const newQuestion: Question = {
      id: newId,
      order: questions.length,
      text: '',
      durationSeconds: settings.defaultDurationSeconds,
      options: [
        { id: `opt_${Date.now()}_1`, text: '' },
        { id: `opt_${Date.now()}_2`, text: '' },
        { id: `opt_${Date.now()}_3`, text: '' },
        { id: `opt_${Date.now()}_4`, text: '' },
      ],
      correctOptionId: `opt_${Date.now()}_1`,
      explanation: '',
    };
    setQuestions([...questions, newQuestion]);
    setSelectedQuestionIndex(questions.length);
  };

  const duplicateCurrentQuestion = () => {
    const q = questions[selectedQuestionIndex];
    if (!q) return;

    const optId1 = `opt_${Date.now()}_1`;
    const optId2 = `opt_${Date.now()}_2`;
    const optId3 = `opt_${Date.now()}_3`;
    const optId4 = `opt_${Date.now()}_4`;

    const optMap: Record<string, string> = {
      [q.options[0].id]: optId1,
      [q.options[1].id]: optId2,
      [q.options[2].id]: optId3,
      [q.options[3].id]: optId4,
    };

    const cloned: Question = {
      id: `q_${Date.now()}`,
      order: questions.length,
      text: `${q.text} (Copy)`,
      durationSeconds: q.durationSeconds,
      options: [
        { id: optId1, text: q.options[0].text },
        { id: optId2, text: q.options[1].text },
        { id: optId3, text: q.options[2].text },
        { id: optId4, text: q.options[3].text },
      ],
      correctOptionId: optMap[q.correctOptionId] || optId1,
      explanation: q.explanation,
    };

    setQuestions([...questions, cloned]);
    setSelectedQuestionIndex(questions.length);
    showToast('Question duplicated', 'info');
  };

  const deleteCurrentQuestion = () => {
    if (questions.length <= 1) {
      showToast('A quiz must contain at least one question', 'error');
      return;
    }
    const updated = questions.filter((_, idx) => idx !== selectedQuestionIndex);
    // re-index order
    const reordered = updated.map((q, idx) => ({ ...q, order: idx }));
    setQuestions(reordered);
    setSelectedQuestionIndex(Math.max(0, selectedQuestionIndex - 1));
    showToast('Question deleted', 'info');
  };

  const moveQuestion = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= questions.length) return;

    const updated = [...questions];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;

    const reordered = updated.map((q, idx) => ({ ...q, order: idx }));
    setQuestions(reordered);
    setSelectedQuestionIndex(targetIndex);
  };

  const updateSelectedQuestion = (fields: Partial<Question>) => {
    const updated = [...questions];
    updated[selectedQuestionIndex] = { ...updated[selectedQuestionIndex], ...fields };
    setQuestions(updated);
  };

  const updateOptionText = (optionIndex: number, text: string) => {
    const q = questions[selectedQuestionIndex];
    if (!q) return;
    const newOptions = [...q.options] as [QuestionOption, QuestionOption, QuestionOption, QuestionOption];
    newOptions[optionIndex] = { ...newOptions[optionIndex], text };
    updateSelectedQuestion({ options: newOptions });
  };

  // Save Quiz Handler (Draft or Publish)
  const handleSaveQuiz = async (status: 'draft' | 'published') => {
    if (!title.trim()) {
      showToast('Please enter a quiz title in Step 1', 'error');
      setCurrentStep(1);
      return;
    }

    // If publishing, check questions
    if (status === 'published') {
      if (questions.length === 0) {
        showToast('Please add at least one question before publishing', 'error');
        setCurrentStep(2);
        return;
      }
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.text.trim()) {
          showToast(`Question ${i + 1} text is empty`, 'error');
          setSelectedQuestionIndex(i);
          setCurrentStep(2);
          return;
        }
        for (let j = 0; j < 4; j++) {
          if (!q.options[j].text.trim()) {
            showToast(`Question ${i + 1} option ${j + 1} is empty`, 'error');
            setSelectedQuestionIndex(i);
            setCurrentStep(2);
            return;
          }
        }
      }
    }

    try {
      setSaving(true);
      const payload = {
        title: title.trim(),
        description: description.trim(),
        subject: subject.trim(),
        instructions: instructions.trim(),
        coverImageUrl: coverImageUrl.trim(),
        status,
        questions: questions.map((q, idx) => ({
          ...q,
          order: idx,
        })),
        settings,
      };

      if (quizId) {
        await updateQuiz(quizId, payload);
        showToast(`Quiz updated as ${status}!`, 'success');
      } else {
        await createQuiz(payload);
        showToast(`Quiz created as ${status}!`, 'success');
      }
      onBack();
    } catch (err: any) {
      showToast(err.message || 'Failed to save quiz', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center space-y-4">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-400">Loading quiz details...</p>
      </div>
    );
  }

  const currentQ = questions[selectedQuestionIndex] || DEFAULT_QUESTION;
  const colors: AnswerColor[] = ['RED', 'BLUE', 'YELLOW', 'GREEN'];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header & Step Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 text-slate-400 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-xl transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">
              {quizId ? 'Edit Quiz' : 'Create New Quiz'}
            </h2>
            <p className="text-xs text-slate-400">
              {title || 'Untitled Quiz'} • {questions.length} questions
            </p>
          </div>
        </div>

        {/* Step Indicators */}
        <div className="flex items-center gap-1 bg-[#111827] p-1 rounded-2xl border border-white/[0.07]">
          {[
            { num: 1, label: 'Info' },
            { num: 2, label: 'Questions' },
            { num: 3, label: 'Settings' },
            { num: 4, label: 'Preview' },
          ].map((s) => (
            <button
              key={s.num}
              onClick={() => setCurrentStep(s.num as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                currentStep === s.num
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>{s.num}.</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* STEP 1: BASIC INFORMATION */}
      {currentStep === 1 && (
        <div className="max-w-2xl mx-auto bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] rounded-2xl p-6 md:p-8 space-y-6">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Info className="w-5 h-5 text-blue-400" />
              <span>Step 1: Basic Information</span>
            </h3>
            <p className="text-xs text-slate-400">
              Define the core details for your classroom quiz session.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Quiz Title <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Science & Physics Chapter 4"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Subject / Category</label>
                <input
                  type="text"
                  placeholder="e.g. Physics, History, Math"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Cover Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={coverImageUrl}
                  onChange={(e) => setCoverImageUrl(e.target.value)}
                  className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Description</label>
              <textarea
                placeholder="Brief summary of what this quiz covers..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Student Instructions</label>
              <textarea
                placeholder="Instructions displayed on projector before questions start (e.g. Look up at the screen to read options and choose your color)..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                rows={2}
                className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-white/[0.06]">
            <button
              onClick={() => handleSaveQuiz('draft')}
              disabled={saving}
              className="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.11] rounded-xl transition-colors"
            >
              Save as Draft
            </button>

            <button
              onClick={() => setCurrentStep(2)}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
            >
              <span>Next: Add Questions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: QUESTION BUILDER */}
      {currentStep === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Question List Sidebar */}
          <div className="lg:col-span-4 bg-[#111827] border border-white/[0.07] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Questions ({questions.length})
              </span>
              <button
                onClick={addQuestion}
                className="flex items-center gap-1.5 text-xs font-bold bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 px-3 py-1.5 rounded-xl transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Question</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {questions.map((q, idx) => (
                <div
                  key={q.id || idx}
                  onClick={() => setSelectedQuestionIndex(idx)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                    selectedQuestionIndex === idx
                      ? 'bg-white/[0.06] border-blue-500/60 shadow-sm'
                      : 'bg-[#0B1120] border-white/[0.06] hover:border-white/[0.12] text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                        selectedQuestionIndex === idx
                          ? 'bg-blue-600 text-white'
                          : 'bg-white/[0.06] text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <p className="text-xs font-medium text-white truncate max-w-[150px]">
                      {q.text || 'Untitled Question'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        moveQuestion(idx, 'up');
                      }}
                      disabled={idx === 0}
                      className="p-1 text-slate-500 hover:text-white disabled:opacity-20"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        moveQuestion(idx, 'down');
                      }}
                      disabled={idx === questions.length - 1}
                      className="p-1 text-slate-500 hover:text-white disabled:opacity-20"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Question Editor */}
          <div className="lg:col-span-8 bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold flex items-center justify-center text-sm">
                  {selectedQuestionIndex + 1}
                </span>
                <h4 className="text-base font-bold text-white">Question Details</h4>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={duplicateCurrentQuestion}
                  title="Duplicate Question"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicate</span>
                </button>

                <button
                  onClick={deleteCurrentQuestion}
                  title="Delete Question"
                  className="p-2 text-slate-400 hover:text-red-400 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Question Text & Duration */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Question Text <span className="text-emerald-400">*</span>
                </label>
                <textarea
                  placeholder="Enter your question text here (shown on projector)..."
                  value={currentQ.text}
                  onChange={(e) => updateSelectedQuestion({ text: e.target.value })}
                  rows={3}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    Timer Duration
                  </label>
                  <select
                    value={currentQ.durationSeconds}
                    onChange={(e) =>
                      updateSelectedQuestion({ durationSeconds: parseInt(e.target.value, 10) })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    {[10, 15, 20, 30, 45, 60, 90, 120].map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} seconds
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Question Image URL (Optional)</label>
                  <input
                    type="url"
                    placeholder="https://image-url..."
                    value={currentQ.imageUrl || ''}
                    onChange={(e) => updateSelectedQuestion({ imageUrl: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Exactly 4 Answer Options matching Red, Blue, Yellow, Green */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Four Answer Options (Select Correct Answer)
                </label>
                <span className="text-[11px] text-slate-400">
                  Colors stay consistent with classroom projector & student buttons
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentQ.options.map((option, optIdx) => {
                  const colorKey = colors[optIdx];
                  const cfg = COLOR_CONFIGS[colorKey];
                  const isCorrect = currentQ.correctOptionId === option.id;

                  return (
                    <div
                      key={option.id || optIdx}
                      className={`p-4 rounded-2xl border transition-all ${
                        isCorrect
                          ? 'bg-slate-800/90 border-emerald-500 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900/60 border-slate-700/60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-3.5 h-3.5 rounded-full ${cfg.bgClass} inline-block`}
                            style={{ backgroundColor: cfg.hex }}
                          />
                          <span className="text-xs font-bold text-white uppercase tracking-wider">
                            {cfg.name} ({cfg.shape})
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => updateSelectedQuestion({ correctOptionId: option.id })}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                            isCorrect
                              ? 'bg-emerald-500 text-slate-950 shadow-sm'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {isCorrect ? <Check className="w-3.5 h-3.5" /> : null}
                          <span>{isCorrect ? 'Correct' : 'Mark Correct'}</span>
                        </button>
                      </div>

                      <input
                        type="text"
                        placeholder={`Option ${optIdx + 1} text...`}
                        value={option.text}
                        onChange={(e) => updateOptionText(optIdx, e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                        required
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Explanation */}
            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-semibold text-slate-300">
                Answer Explanation (Revealed on projector after question locks)
              </label>
              <textarea
                placeholder="Optional explanation of why this answer is correct..."
                value={currentQ.explanation || ''}
                onChange={(e) => updateSelectedQuestion({ explanation: e.target.value })}
                rows={2}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Bottom Nav */}
            <div className="flex justify-between pt-4 border-t border-slate-800">
              <button
                onClick={() => setCurrentStep(1)}
                className="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
              >
                Back to Info
              </button>

              <button
                onClick={() => setCurrentStep(3)}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
              >
                <span>Next: Quiz Settings</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: QUIZ SETTINGS */}
      {currentStep === 3 && (
        <div className="max-w-2xl mx-auto bg-slate-800/40 border border-slate-700/60 rounded-3xl p-6 md:p-8 space-y-6">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-emerald-400" />
              <span>Step 3: Classroom & Gameplay Settings</span>
            </h3>
            <p className="text-xs text-slate-400">
              Configure leaderboard duration, timer defaults, and participation bounds.
            </p>
          </div>

          <div className="space-y-4">
            {/* Show Leaderboard Toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-2xl">
              <div>
                <p className="text-sm font-bold text-white">Live Leaderboard After Each Question</p>
                <p className="text-xs text-slate-400">Show top students and point podium after answer reveal</p>
              </div>
              <input
                type="checkbox"
                checked={settings.showLeaderboard}
                onChange={(e) => setSettings({ ...settings, showLeaderboard: e.target.checked })}
                className="w-5 h-5 rounded accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Leaderboard Duration Slider */}
            {settings.showLeaderboard && (
              <div className="space-y-2 p-4 bg-slate-900 border border-slate-800 rounded-2xl">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-300">Leaderboard Display Duration</span>
                  <span className="font-bold text-emerald-400">{settings.leaderboardDurationSeconds} seconds</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={settings.leaderboardDurationSeconds}
                  onChange={(e) =>
                    setSettings({ ...settings, leaderboardDurationSeconds: parseInt(e.target.value, 10) })
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            )}

            {/* Randomize Questions & Answers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-2xl">
                <div>
                  <p className="text-sm font-bold text-white">Shuffle Questions</p>
                  <p className="text-xs text-slate-400">Randomize question sequence</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.randomizeQuestions}
                  onChange={(e) => setSettings({ ...settings, randomizeQuestions: e.target.checked })}
                  className="w-5 h-5 rounded accent-emerald-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-2xl">
                <div>
                  <p className="text-sm font-bold text-white">Shuffle Options</p>
                  <p className="text-xs text-slate-400">Randomize option colors</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.randomizeAnswers}
                  onChange={(e) => setSettings({ ...settings, randomizeAnswers: e.target.checked })}
                  className="w-5 h-5 rounded accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Max Participants */}
            <div className="space-y-1.5 p-4 bg-slate-900 border border-slate-800 rounded-2xl">
              <label className="text-xs font-semibold text-slate-300">
                Classroom Room Capacity (Target: 50+ students)
              </label>
              <input
                type="number"
                min={2}
                max={100}
                value={settings.maxParticipants}
                onChange={(e) => setSettings({ ...settings, maxParticipants: parseInt(e.target.value, 10) || 60 })}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[11px] text-slate-500">
                Default 60 gives comfortable headroom for 50 simultaneous active students.
              </span>
            </div>

            {/* Student Mobile Display Mode */}
            <div className="flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-2xl">
              <div>
                <p className="text-sm font-bold text-white">Show Questions on Student Phones</p>
                <p className="text-xs text-slate-400">
                  {settings.showQuestionsOnStudentDevice
                    ? 'Students see the question text & answers on their phones (dual display)'
                    : 'Students see only 4 colored buttons — they read questions from the projector (anti-cheat default)'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.showQuestionsOnStudentDevice || false}
                onChange={(e) => setSettings({ ...settings, showQuestionsOnStudentDevice: e.target.checked })}
                className="w-5 h-5 rounded accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={() => setCurrentStep(2)}
              className="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
            >
              Back to Questions
            </button>

            <button
              onClick={() => setCurrentStep(4)}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
            >
              <span>Next: Preview & Publish</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: PREVIEW & PUBLISH */}
      {currentStep === 4 && (
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Preview Mode Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-emerald-400" />
                <span>Interactive Dual Preview</span>
              </h3>
              <p className="text-xs text-slate-400">
                Verify what the projector displays vs. what student phones see.
              </p>
            </div>

            <div className="flex items-center gap-1 bg-[#0B1120] p-1 rounded-xl border border-white/[0.07]">
              <button
                onClick={() => setPreviewMode('projector')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  previewMode === 'projector'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>Projector View</span>
              </button>
              <button
                onClick={() => setPreviewMode('mobile')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  previewMode === 'mobile'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Student Mobile View</span>
              </button>
            </div>
          </div>

          {/* PROJECTOR PREVIEW FRAME */}
          {previewMode === 'projector' && (
            <div className="bg-slate-950 border-4 border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-rose-300 bg-rose-950/60 border border-rose-500/40 px-3 py-1 rounded-full uppercase tracking-wider">
                    Projector Display Simulation
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">{title}</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 bg-slate-900 px-3 py-1 rounded-xl border border-slate-800">
                  <Clock className="w-4 h-4" />
                  <span>{currentQ.durationSeconds}s</span>
                </div>
              </div>

              {/* Big Question Text */}
              <div className="py-6 text-center">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                  Question 1 of {questions.length}
                </span>
                <h2 className="text-2xl md:text-3xl font-black text-white mt-2 max-w-2xl mx-auto leading-snug">
                  {currentQ.text || 'Enter your question text in Step 2'}
                </h2>
              </div>

              {/* 4 Colored Option Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentQ.options.map((option, optIdx) => {
                  const colorKey = colors[optIdx];
                  const cfg = COLOR_CONFIGS[colorKey];
                  const isCorrect = currentQ.correctOptionId === option.id;

                  return (
                    <div
                      key={option.id}
                      className={`text-white p-5 rounded-2xl shadow-lg flex items-center gap-4 transition-transform hover:scale-[1.01]`}
                      style={{ backgroundColor: cfg.hex, color: cfg.id === 'YELLOW' ? '#111827' : '#FFFFFF' }}
                    >
                      <div className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center font-black text-lg">
                        {optIdx === 0 ? '▲' : optIdx === 1 ? '◆' : optIdx === 2 ? '●' : '■'}
                      </div>
                      <div className="overflow-hidden flex-1">
                        <span className="text-xs uppercase font-extrabold tracking-wider opacity-80 flex items-center gap-1.5">
                          {cfg.name}
                          {isCorrect && (
                            <span className="bg-black/30 border border-white/30 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                              CORRECT ANSWER
                            </span>
                          )}
                        </span>
                        <p className="text-base font-bold leading-tight break-words">
                          {option.text || `Option ${optIdx + 1}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-center text-xs text-slate-500 pt-2">
                Classroom Projector View: High-contrast text options with matching colors.
              </div>
            </div>
          )}

          {/* STUDENT MOBILE PREVIEW FRAME */}
          {previewMode === 'mobile' && (
            <div className="max-w-sm mx-auto bg-slate-950 border-8 border-slate-800 rounded-[40px] p-6 shadow-2xl space-y-4">
              <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-2" />

              <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs text-slate-400">
                <span>Sanjivani Arena Mobile</span>
                <span className="font-mono text-emerald-400 font-bold">{currentQ.durationSeconds}s left</span>
              </div>

              {/* Student Display Mode Preview Banner */}
              {settings.showQuestionsOnStudentDevice ? (
                <div className="p-3 bg-slate-900 border border-rose-500/40 rounded-2xl text-center space-y-1">
                  <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider block">
                    Dual Q&A Mode Active
                  </span>
                  <p className="text-xs font-bold text-white leading-snug">
                    {currentQ.text || 'Question text appears here on student mobile'}
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-1">
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                    Anti-Cheating Guard Active
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Look at the classroom projector screen and tap the matching color.
                  </p>
                </div>
              )}

              {/* The 4 Color Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                {colors.map((c, idx) => {
                  const cfg = COLOR_CONFIGS[c];
                  const isSelected = previewSelectedOption === c;
                  const optText = currentQ.options[idx]?.text;

                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPreviewSelectedOption(c)}
                      className={`aspect-square rounded-3xl p-2 flex flex-col items-center justify-center shadow-lg transition-transform active:scale-95 ${
                        isSelected ? 'ring-4 ring-white' : ''
                      }`}
                      style={{ backgroundColor: cfg.hex, color: cfg.id === 'YELLOW' ? '#111827' : '#FFFFFF' }}
                    >
                      <span className="text-3xl font-black">
                        {idx === 0 ? '▲' : idx === 1 ? '◆' : idx === 2 ? '●' : '■'}
                      </span>
                      <span className="text-xs font-bold tracking-wider mt-1 opacity-90 text-center break-words max-w-full">
                        {settings.showQuestionsOnStudentDevice && optText ? optText : cfg.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {previewSelectedOption && (
                <div className="p-2.5 bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-center rounded-xl text-xs font-semibold">
                  Submitted: {previewSelectedOption} ✓
                </div>
              )}
            </div>
          )}

          {/* Action Footer: Save as Draft or Publish */}
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <button
              onClick={() => setCurrentStep(3)}
              className="px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
            >
              Back to Settings
            </button>

            <div className="flex items-center gap-3">
              <button
                onClick={() => handleSaveQuiz('draft')}
                disabled={saving}
                className="px-5 py-2.5 text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 transition-colors disabled:opacity-50"
              >
                Save as Draft
              </button>

              <button
                onClick={() => handleSaveQuiz('published')}
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50 active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Publish Quiz'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
