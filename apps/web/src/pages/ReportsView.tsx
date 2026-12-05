import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  CheckCircle2,
  Table,
  HelpCircle,
  Users,
} from 'lucide-react';
import { fetchTeacherSessions } from '../api/session';
import { downloadReportCSV } from '../api/analytics';
import { QuizReportModal } from '../components/QuizReportModal';
import type { ViewType } from '../components/Sidebar';

interface ReportsViewProps {
  onNavigate: (view: ViewType) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ onNavigate, showToast }) => {
  const [completedSessions, setCompletedSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReportSessionId, setSelectedReportSessionId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const res = await fetchTeacherSessions('completed');
        setCompletedSessions(res.sessions || []);
      } catch (err: any) {
        showToast(err.message || 'Failed to load session reports', 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [showToast]);

  const handleDownload = async (type: 'summary' | 'questions' | 'student', id: string) => {
    try {
      showToast(`Generating ${type} CSV report...`, 'info');
      await downloadReportCSV(type, id);
      showToast('CSV report downloaded successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to download report', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
            <FileText className="w-6 h-6 text-amber-400" />
            <span>Reports & Exports Center</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Download institutional grade CSV records with built-in formula injection defenses.
          </p>
        </div>
      </div>

      {/* 3 Export Type Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Quiz Summary */}
        <div className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between transition-all">
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500/60 to-transparent" />
          <div>
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-3">
              <Table className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">Quiz Summary Report</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Comprehensive session overview with date, class averages, participant standings, accuracy %, and speed bonus breakdown.
            </p>
          </div>
          {completedSessions.length > 0 ? (
            <button
              onClick={() => handleDownload('summary', completedSessions[0].id)}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export Latest Summary</span>
            </button>
          ) : (
            <div className="text-xs text-slate-500 italic text-center py-2">Complete a quiz to export</div>
          )}
        </div>

        {/* Card 2: Question-Wise Analysis */}
        <div className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between transition-all">
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-500/65 to-transparent" />
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">Question Analysis Report</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Deep dive for every question: correct answer distribution, wrong option counts, skipped rate, and avg response times.
            </p>
          </div>
          {completedSessions.length > 0 ? (
            <button
              onClick={() => handleDownload('questions', completedSessions[0].id)}
              className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export Question Data</span>
            </button>
          ) : (
            <div className="text-xs text-slate-500 italic text-center py-2">Complete a quiz to export</div>
          )}
        </div>

        {/* Card 3: Student History Report */}
        <div className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between transition-all">
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-teal-500/65 to-transparent" />
          <div>
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-3">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">Students Directory Report</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Multi-quiz longitudinal tracking: total attendance, cumulative points earned, coins balance, and performance progression.
            </p>
          </div>
          <button
            onClick={() => onNavigate('students')}
            className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-teal-300 text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Users className="w-4 h-4" />
            <span>Select Student from Directory</span>
          </button>
        </div>
      </div>

      {/* Completed Sessions Table */}
      <div className="rounded-2xl bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-5 space-y-4">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>Completed Quiz Sessions Available for Export</span>
        </h3>

        {loading ? (
          <div className="h-40 rounded-xl bg-[#0B1120] animate-pulse" />
        ) : completedSessions.length === 0 ? (
          <div className="text-center py-10 space-y-2 text-slate-500">
            <p className="text-xs">No completed classroom sessions yet.</p>
            <button
              onClick={() => onNavigate('my-quizzes')}
              className="text-xs text-blue-400 font-semibold hover:underline"
            >
              Start a quiz from My Quizzes &rarr;
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1120] text-slate-400 uppercase tracking-wider font-semibold border-b border-white/[0.07]">
                <tr>
                  <th className="py-3 px-4">Room PIN</th>
                  <th className="py-3 px-4">Quiz Title</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4 text-center">Participants</th>
                  <th className="py-3 px-4">Completed Date</th>
                  <th className="py-3 px-4 text-right">Download CSV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {completedSessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-blue-300">{sess.roomCode}</td>
                    <td className="py-3 px-4 font-bold text-white">{sess.quizTitle}</td>
                    <td className="py-3 px-4 text-slate-400">{sess.subject}</td>
                    <td className="py-3 px-4 text-center font-bold text-white">{sess.participantCount}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {sess.endedAt ? new Date(sess.endedAt).toLocaleDateString() : 'Recent'}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedReportSessionId(sess.id)}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 font-semibold transition-colors"
                      >
                        Inspect Report
                      </button>
                      <button
                        onClick={() => handleDownload('summary', sess.id)}
                        className="px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-300 font-semibold transition-colors"
                      >
                        Summary CSV
                      </button>
                      <button
                        onClick={() => handleDownload('questions', sess.id)}
                        className="px-2.5 py-1 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/20 text-teal-300 font-semibold transition-colors"
                      >
                        Questions CSV
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect Quiz Report Modal */}
      {selectedReportSessionId && (
        <QuizReportModal
          sessionId={selectedReportSessionId}
          onClose={() => setSelectedReportSessionId(null)}
          onViewStudent={() => {
            setSelectedReportSessionId(null);
            onNavigate('students');
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
};
