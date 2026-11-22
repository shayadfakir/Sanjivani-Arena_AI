import React, { useState, useEffect } from 'react';
import { fetchStudentPerformanceForTeacher, downloadReportCSV } from '../api/analytics';
import type { StudentPerformanceReport } from '@classquiz/shared';
import {
  X,
  User,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Calendar,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';

interface StudentPerformanceModalProps {
  studentId: string;
  onClose: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const StudentPerformanceModal: React.FC<StudentPerformanceModalProps> = ({
  studentId,
  onClose,
  showToast,
}) => {
  const [report, setReport] = useState<StudentPerformanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        setLoading(true);
        const data = await fetchStudentPerformanceForTeacher(studentId);
        if (isMounted) setReport(data);
      } catch (err: any) {
        if (isMounted) showToast(err.message || 'Failed to load student performance', 'error');
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [studentId, showToast]);

  const handleExportCSV = async () => {
    try {
      setExporting(true);
      await downloadReportCSV('student', studentId);
      showToast('Student report CSV downloaded successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to download student report', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-800 bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white">{report?.displayName || 'Student Profile'}</h2>
              <p className="text-xs text-slate-400 font-mono">{report?.email || studentId}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              disabled={exporting || loading}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>{exporting ? 'Exporting...' : 'Export Report CSV'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-24 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-slate-400">Loading student classroom performance records...</p>
            </div>
          ) : !report ? (
            <div className="py-20 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-slate-300 font-semibold">Could not load student report</p>
            </div>
          ) : (
            <>
              {/* Stat Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
                  <p className="text-xs text-slate-400 font-semibold uppercase">Total Quizzes</p>
                  <p className="text-2xl font-black text-white mt-1">{report.totalQuizzes}</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
                  <p className="text-xs text-slate-400 font-semibold uppercase">Total Score</p>
                  <p className="text-2xl font-black text-emerald-400 mt-1">{report.totalPoints} pts</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
                  <p className="text-xs text-slate-400 font-semibold uppercase">Accuracy</p>
                  <p className="text-2xl font-black text-cyan-400 mt-1">{report.accuracyPercentage}%</p>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
                  <p className="text-xs text-slate-400 font-semibold uppercase">Avg Response Time</p>
                  <p className="text-2xl font-black text-indigo-400 mt-1">
                    {(report.averageResponseTimeMs / 1000).toFixed(1)}s
                  </p>
                </div>
              </div>

              {/* Answer Metrics */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Correct Answers</p>
                    <p className="text-lg font-black text-white">{report.correctAnswers}</p>
                  </div>
                </div>
                <div className="bg-rose-950/20 border border-rose-500/20 rounded-2xl p-3.5 flex items-center gap-3">
                  <XCircle className="w-6 h-6 text-rose-400 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Incorrect Answers</p>
                    <p className="text-lg font-black text-white">{report.incorrectAnswers}</p>
                  </div>
                </div>
                <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3.5 flex items-center gap-3">
                  <HelpCircle className="w-6 h-6 text-slate-400 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">Questions Skipped</p>
                    <p className="text-lg font-black text-white">{report.skippedQuestions}</p>
                  </div>
                </div>
              </div>

              {/* Quiz-Wise History Table */}
              <div className="space-y-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>Classroom Quiz History</span>
                </h3>

                <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-900/60">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="bg-slate-800/60 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-3 px-4">Quiz Title</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4 text-right">Score</th>
                          <th className="py-3 px-4 text-right">Coins</th>
                          <th className="py-3 px-4 text-center">Accuracy</th>
                          <th className="py-3 px-4 text-right">Final Rank</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {report.quizHistory.map((h, i) => (
                          <tr key={i} className="hover:bg-slate-800/30">
                            <td className="py-3.5 px-4 font-bold text-white">{h.quizTitle}</td>
                            <td className="py-3.5 px-4 text-slate-400 text-xs">
                              {new Date(h.date).toLocaleDateString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                              {h.score}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-amber-400">+{h.coins}</td>
                            <td className="py-3.5 px-4 text-center font-semibold text-slate-200">
                              {h.accuracyPercentage}%
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                              #{h.rank} / {h.totalParticipants}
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

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/60 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
