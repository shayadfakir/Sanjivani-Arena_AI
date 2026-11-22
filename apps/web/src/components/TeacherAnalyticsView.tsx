import React, { useState, useEffect, useCallback } from 'react';
import {
  fetchTeacherOverview,
  downloadReportCSV,
  type TeacherAnalyticsQuery,
} from '../api/analytics';
import type { TeacherAnalyticsResponse } from '@classquiz/shared';
import { QuizReportModal } from './QuizReportModal';
import { StudentPerformanceModal } from './StudentPerformanceModal';
import {
  BarChart3,
  CheckCircle2,
  TrendingUp,
  FileSpreadsheet,
  Download,
  Filter,
  RefreshCw,
  Eye,
  Award,
  HelpCircle,
  PieChart,
} from 'lucide-react';

interface TeacherAnalyticsViewProps {
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const TeacherAnalyticsView: React.FC<TeacherAnalyticsViewProps> = ({ showToast }) => {
  const [data, setData] = useState<TeacherAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'custom'>('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  // Modals
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const query: TeacherAnalyticsQuery = {
        dateRange,
        startDate: dateRange === 'custom' && startDate ? new Date(startDate).toISOString() : undefined,
        endDate: dateRange === 'custom' && endDate ? new Date(endDate).toISOString() : undefined,
        subject: subjectFilter.trim() || undefined,
      };

      const res = await fetchTeacherOverview(query);
      setData(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to load teacher analytics', 'error');
    } finally {
      setLoading(false);
    }
  }, [dateRange, startDate, endDate, subjectFilter, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportSummary = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await downloadReportCSV('summary', sessionId);
      showToast('Quiz summary CSV downloaded', 'success');
    } catch (err: any) {
      showToast(err.message || 'Export failed', 'error');
    }
  };

  const handleExportQuestions = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await downloadReportCSV('questions', sessionId);
      showToast('Question analysis CSV downloaded', 'success');
    } catch (err: any) {
      showToast(err.message || 'Export failed', 'error');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-white tracking-tight flex items-center gap-2">
            <BarChart3 className="w-8 h-8 text-emerald-400" />
            <span>Classroom Analytics & Insights</span>
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Real-time aggregate telemetry, question accuracy, score distribution, and CSV export.
          </p>
        </div>

        <button
          onClick={loadAnalytics}
          disabled={loading}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-4 py-2.5 rounded-xl text-xs border border-slate-700 transition-colors self-start md:self-auto disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {(['7d', '30d', '90d', 'custom'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  dateRange === r
                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {r === '7d' ? 'Last 7 Days' : r === '30d' ? 'Last 30 Days' : r === '90d' ? 'Last 90 Days' : 'Custom'}
              </button>
            ))}
          </div>

          {dateRange === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
              />
              <span className="text-slate-500 text-xs">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Filter by subject..."
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 w-44"
            />
          </div>
          <button
            onClick={loadAnalytics}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700"
          >
            Apply
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="py-24 text-center space-y-3">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Aggregating live classroom records...</p>
        </div>
      ) : !data ? (
        <div className="py-20 text-center text-slate-400">No analytics data available</div>
      ) : (
        <>
          {/* 6 Key Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 sm:gap-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Quizzes Created</p>
              <p className="text-2xl font-black text-white mt-1.5">{data.overview.totalQuizzesCreated}</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Quizzes Completed</p>
              <p className="text-2xl font-black text-indigo-400 mt-1.5">{data.overview.totalQuizzesCompleted}</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Unique Students</p>
              <p className="text-2xl font-black text-cyan-400 mt-1.5">{data.overview.totalStudentsParticipated}</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Answers Submitted</p>
              <p className="text-2xl font-black text-white mt-1.5">{data.overview.totalQuestionsAnswered}</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Average Accuracy</p>
              <p className="text-2xl font-black text-emerald-400 mt-1.5">{data.overview.averageQuizAccuracy}%</p>
            </div>
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Average Score</p>
              <p className="text-2xl font-black text-amber-400 mt-1.5">{data.overview.averageStudentScore} pts</p>
            </div>
          </div>

          {/* Charts Row 1: Participation Over Time & Performance Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Participation Over Time */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                <span>Student Participation Over Time</span>
              </h3>

              {data.charts.quizParticipationOverTime.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-xs text-slate-500">
                  No completed sessions in this date range
                </div>
              ) : (
                <div className="h-48 flex items-end gap-2 pt-6 pb-2 px-2 bg-slate-950/40 rounded-2xl border border-slate-800/60">
                  {data.charts.quizParticipationOverTime.map((item, idx) => {
                    const maxVal = Math.max(
                      1,
                      ...data.charts.quizParticipationOverTime.map((i) => i.participants)
                    );
                    const heightPct = Math.max(12, Math.round((item.participants / maxVal) * 100));

                    return (
                      <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-mono text-emerald-400 font-bold">
                          {item.participants} st.
                        </span>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-full rounded-t-lg bg-gradient-to-t from-emerald-600 to-teal-400 group-hover:from-emerald-500 group-hover:to-teal-300 transition-all shadow-md shadow-emerald-500/10"
                        />
                        <span className="text-[9px] font-mono text-slate-400 truncate max-w-[48px]">
                          {item.date}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Chart 2: Student Performance Distribution */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <PieChart className="w-5 h-5 text-cyan-400" />
                <span>Student Performance Distribution (Accuracy)</span>
              </h3>

              <div className="space-y-3 pt-2">
                {data.charts.studentPerformanceDistribution.map((item) => (
                  <div key={item.bracket} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">{item.bracket}</span>
                      <span className="font-mono text-slate-400">
                        {item.count} student(s) ({item.percentage}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${item.percentage}%` }}
                        className={`h-full rounded-full transition-all ${
                          item.bracket === '81-100%'
                            ? 'bg-emerald-400'
                            : item.bracket === '61-80%'
                            ? 'bg-cyan-400'
                            : item.bracket === '41-60%'
                            ? 'bg-indigo-400'
                            : item.bracket === '21-40%'
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Charts Row 2: Question-Wise Accuracy & Correct vs Incorrect */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 3: Question-Wise Accuracy */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-indigo-400" />
                <span>Question-Wise Accuracy % Across Sessions</span>
              </h3>

              {data.charts.questionWiseAccuracy.length === 0 ? (
                <div className="h-44 flex items-center justify-center text-xs text-slate-500">
                  No question submissions recorded yet
                </div>
              ) : (
                <div className="h-44 flex items-end gap-3 pt-6 pb-2 px-4 bg-slate-950/40 rounded-2xl border border-slate-800/60">
                  {data.charts.questionWiseAccuracy.map((q) => (
                    <div key={q.questionNumber} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-mono text-indigo-300 font-bold">
                        {q.accuracyPercentage}%
                      </span>
                      <div
                        style={{ height: `${Math.max(10, q.accuracyPercentage)}%` }}
                        className={`w-full rounded-t-lg transition-all ${
                          q.accuracyPercentage >= 70
                            ? 'bg-emerald-500'
                            : q.accuracyPercentage >= 40
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                      />
                      <span className="text-[10px] font-mono text-slate-400 font-bold">
                        Q{q.questionNumber}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chart 4: Correct vs Incorrect Segmented Gauge */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span>Overall Submission Breakdown</span>
              </h3>

              <div className="space-y-4 pt-2">
                {(() => {
                  const total =
                    data.charts.correctVsIncorrect.correct +
                    data.charts.correctVsIncorrect.incorrect +
                    data.charts.correctVsIncorrect.unanswered;

                  const correctPct = total > 0 ? Math.round((data.charts.correctVsIncorrect.correct / total) * 100) : 0;
                  const incorrectPct = total > 0 ? Math.round((data.charts.correctVsIncorrect.incorrect / total) * 100) : 0;
                  const unansweredPct = total > 0 ? Math.max(0, 100 - correctPct - incorrectPct) : 0;

                  return (
                    <>
                      <div className="h-6 rounded-xl bg-slate-800 overflow-hidden flex shadow-inner">
                        <div style={{ width: `${correctPct}%` }} className="bg-emerald-500 transition-all" />
                        <div style={{ width: `${incorrectPct}%` }} className="bg-rose-500 transition-all" />
                        <div style={{ width: `${unansweredPct}%` }} className="bg-slate-700 transition-all" />
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2">
                        <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3 text-center">
                          <p className="text-[10px] text-emerald-400 font-bold uppercase">Correct</p>
                          <p className="text-lg font-black text-white mt-1">
                            {data.charts.correctVsIncorrect.correct} ({correctPct}%)
                          </p>
                        </div>
                        <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3 text-center">
                          <p className="text-[10px] text-rose-400 font-bold uppercase">Incorrect</p>
                          <p className="text-lg font-black text-white mt-1">
                            {data.charts.correctVsIncorrect.incorrect} ({incorrectPct}%)
                          </p>
                        </div>
                        <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-3 text-center">
                          <p className="text-[10px] text-slate-400 font-bold uppercase">Unanswered</p>
                          <p className="text-lg font-black text-white mt-1">
                            {data.charts.correctVsIncorrect.unanswered} ({unansweredPct}%)
                          </p>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Completed Quizzes Table */}
          <div className="space-y-4">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-400" />
              <span>Completed Classroom Quizzes ({data.recentCompletedSessions.length})</span>
            </h3>

            {data.recentCompletedSessions.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center text-slate-400">
                No completed quiz sessions match your filter criteria.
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
                        <th className="py-3 px-4 text-center">Students</th>
                        <th className="py-3 px-4 text-center">Questions</th>
                        <th className="py-3 px-4 text-right">Avg Score</th>
                        <th className="py-3 px-4 text-center">Accuracy</th>
                        <th className="py-3 px-4 text-right">Reports & Export</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {data.recentCompletedSessions.map((session) => (
                        <tr
                          key={session.sessionId}
                          onClick={() => setSelectedSessionId(session.sessionId)}
                          className="hover:bg-slate-800/40 cursor-pointer transition-colors group"
                        >
                          <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">{session.roomCode}</td>
                          <td className="py-3.5 px-4 font-bold text-white max-w-xs truncate group-hover:text-emerald-400 transition-colors">
                            {session.quizTitle}
                          </td>
                          <td className="py-3.5 px-4 text-slate-400 text-xs">
                            {new Date(session.endedAt).toLocaleDateString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-center font-bold text-white">
                            {session.totalParticipants}
                          </td>
                          <td className="py-3.5 px-4 text-center text-slate-300">
                            {session.totalQuestions}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                            {session.averageScore}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                session.averageAccuracy >= 75
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : session.averageAccuracy >= 40
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {session.averageAccuracy}%
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedSessionId(session.sessionId);
                                }}
                                title="View Performance Report"
                                className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(e) => handleExportSummary(session.sessionId, e)}
                                title="Download Summary CSV"
                                className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-colors"
                              >
                                <FileSpreadsheet className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(e) => handleExportQuestions(session.sessionId, e)}
                                title="Download Questions CSV"
                                className="p-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 transition-colors"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Quiz Report Modal */}
      {selectedSessionId && (
        <QuizReportModal
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
          onViewStudent={(studentId) => {
            setSelectedStudentId(studentId);
          }}
          showToast={showToast}
        />
      )}

      {/* Individual Student Performance Modal */}
      {selectedStudentId && (
        <StudentPerformanceModal
          studentId={selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
          showToast={showToast}
        />
      )}
    </div>
  );
};
