import React, { useState, useEffect } from 'react';
import { fetchQuizReport, downloadReportCSV } from '../api/analytics';
import type { QuizDetailedReport } from '@classquiz/shared';
import {
  X,
  Download,
  Award,
  HelpCircle,
  AlertCircle,
  FileSpreadsheet,
  Flame,
  Frown,
} from 'lucide-react';

interface QuizReportModalProps {
  sessionId: string;
  onClose: () => void;
  onViewStudent?: (studentId: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const QuizReportModal: React.FC<QuizReportModalProps> = ({
  sessionId,
  onClose,
  onViewStudent,
  showToast,
}) => {
  const [report, setReport] = useState<QuizDetailedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingSummary, setExportingSummary] = useState(false);
  const [exportingQuestions, setExportingQuestions] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        setLoading(true);
        const data = await fetchQuizReport(sessionId);
        if (isMounted) setReport(data);
      } catch (err: any) {
        if (isMounted) showToast(err.message || 'Failed to load quiz report', 'error');
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [sessionId, showToast]);

  const handleExportSummary = async () => {
    try {
      setExportingSummary(true);
      await downloadReportCSV('summary', sessionId);
      showToast('Quiz summary CSV downloaded successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to download summary CSV', 'error');
    } finally {
      setExportingSummary(false);
    }
  };

  const handleExportQuestions = async () => {
    try {
      setExportingQuestions(true);
      await downloadReportCSV('questions', sessionId);
      showToast('Question analysis CSV downloaded successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to download question analysis CSV', 'error');
    } finally {
      setExportingQuestions(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/60 shrink-0">
          <div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                PIN: {report?.session.roomCode || '...'}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {report?.session.subject || 'Classroom Quiz'}
              </span>
            </div>
            <h2 className="text-2xl font-black text-white mt-1">
              {report?.session.quizTitle || 'Quiz Performance Report'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportSummary}
              disabled={exportingSummary || loading}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{exportingSummary ? 'Exporting...' : 'Summary CSV'}</span>
            </button>
            <button
              onClick={handleExportQuestions}
              disabled={exportingQuestions || loading}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-cyan-400" />
              <span>{exportingQuestions ? 'Exporting...' : 'Questions CSV'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {loading ? (
            <div className="py-24 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-slate-400">Loading comprehensive quiz analytics...</p>
            </div>
          ) : !report ? (
            <div className="py-20 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-slate-300 font-semibold">Failed to load report</p>
            </div>
          ) : (
            <>
              {/* Quick Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Participants</p>
                  <p className="text-xl font-black text-white mt-1">{report.session.totalParticipants}</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Questions</p>
                  <p className="text-xl font-black text-white mt-1">{report.session.totalQuestions}</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Average Score</p>
                  <p className="text-xl font-black text-emerald-400 mt-1">{report.session.averageScore} pts</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">High / Low</p>
                  <p className="text-xl font-black text-white mt-1">
                    {report.session.highestScore} / {report.session.lowestScore}
                  </p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Accuracy</p>
                  <p className="text-xl font-black text-cyan-400 mt-1">{report.session.averageAccuracy}%</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Avg Time</p>
                  <p className="text-xl font-black text-rose-400 mt-1">
                    {(report.session.averageResponseTimeMs / 1000).toFixed(1)}s
                  </p>
                </div>
              </div>

              {/* Easiest vs Hardest Question Highlights */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {report.questions.some((q) => q.isEasiest) && (
                  <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                          Easiest Question
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                          {report.questions.find((q) => q.isEasiest)?.accuracyPercentage}% Accuracy
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-white mt-1">
                        Q{report.questions.find((q) => q.isEasiest)?.questionNumber}:{' '}
                        {report.questions.find((q) => q.isEasiest)?.questionText}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Correct Answer: {report.questions.find((q) => q.isEasiest)?.correctAnswerText}
                      </p>
                    </div>
                  </div>
                )}

                {report.questions.some((q) => q.isHardest) && (
                  <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                      <Frown className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-rose-400 uppercase tracking-wider">
                          Most Challenging Question
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold">
                          {report.questions.find((q) => q.isHardest)?.accuracyPercentage}% Accuracy
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-white mt-1">
                        Q{report.questions.find((q) => q.isHardest)?.questionNumber}:{' '}
                        {report.questions.find((q) => q.isHardest)?.questionText}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Correct Answer: {report.questions.find((q) => q.isHardest)?.correctAnswerText}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Question Analysis Table */}
              <div className="space-y-3">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-rose-400" />
                  <span>Question-Wise Accuracy & Submissions</span>
                </h3>

                <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-900/60">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="bg-slate-800/60 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-4">#</th>
                          <th className="py-3 px-4">Question</th>
                          <th className="py-3 px-4">Correct Answer</th>
                          <th className="py-3 px-4 text-center">Submissions</th>
                          <th className="py-3 px-4 text-center">Correct</th>
                          <th className="py-3 px-4 text-center">Incorrect</th>
                          <th className="py-3 px-4 text-center">Skipped</th>
                          <th className="py-3 px-4 text-center">Accuracy</th>
                          <th className="py-3 px-4 text-right">Avg Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {report.questions.map((q) => (
                          <tr key={q.questionIndex} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-3.5 px-4 font-mono font-bold text-white">Q{q.questionNumber}</td>
                            <td className="py-3.5 px-4 font-medium text-slate-100 max-w-xs truncate">
                              {q.questionText}
                            </td>
                            <td className="py-3.5 px-4 text-emerald-400 font-medium">{q.correctAnswerText}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-white">{q.submissionsCount}</td>
                            <td className="py-3.5 px-4 text-center text-emerald-400 font-bold">{q.correctCount}</td>
                            <td className="py-3.5 px-4 text-center text-rose-400 font-bold">{q.incorrectCount}</td>
                            <td className="py-3.5 px-4 text-center text-slate-500">{q.noAnswerCount}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  q.accuracyPercentage >= 75
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : q.accuracyPercentage >= 40
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {q.accuracyPercentage}%
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                              {(q.averageResponseTimeMs / 1000).toFixed(1)}s
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Student Rankings Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400" />
                    <span>Participant Standings ({report.rankings.length})</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    Click any student to view their multi-quiz performance
                  </span>
                </div>

                <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-900/60">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="bg-slate-800/60 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-4">Rank</th>
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Roll No / PRN</th>
                          <th className="py-3 px-4 text-right">Points</th>
                          <th className="py-3 px-4 text-right">Coins</th>
                          <th className="py-3 px-4 text-center">Correct</th>
                          <th className="py-3 px-4 text-center">Accuracy</th>
                          <th className="py-3 px-4 text-right">Avg Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {report.rankings.map((r) => (
                          <tr
                            key={r.studentId}
                            onClick={() => onViewStudent?.(r.studentId)}
                            className="hover:bg-slate-800/40 cursor-pointer transition-colors group"
                          >
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-black ${
                                  r.rank === 1
                                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                                    : r.rank === 2
                                    ? 'bg-slate-300 text-slate-950'
                                    : r.rank === 3
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {r.rank}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-white group-hover:text-emerald-400 transition-colors">
                              {r.displayName}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-emerald-400">
                              {r.prn || '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-emerald-400 font-mono">
                              {r.totalPoints}
                            </td>
                            <td className="py-3.5 px-4 text-right text-amber-400 font-bold font-mono">
                              +{r.totalCoins}
                            </td>
                            <td className="py-3.5 px-4 text-center font-semibold text-slate-200">
                              {r.correctCount} / {report.session.totalQuestions}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  r.accuracyPercentage >= 75
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : r.accuracyPercentage >= 40
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {r.accuracyPercentage}%
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                              {(r.averageResponseTimeMs / 1000).toFixed(1)}s
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/60 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold transition-colors"
          >
            Close Report
          </button>
        </div>
      </div>
    </div>
  );
};
