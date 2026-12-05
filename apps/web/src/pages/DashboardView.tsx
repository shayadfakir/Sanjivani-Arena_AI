import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Users,
  Play,
  Star,
  Plus,
  BarChart2,
  Download,
  ArrowRight,
  TrendingUp,
  Zap,
  Trophy,
  CheckCircle2,
  UserPlus,
  ArrowUp,
  ChevronDown,
} from 'lucide-react';
import { fetchTeacherDashboard, downloadReportCSV } from '../api/analytics';
import { useAuth } from '../context/AuthContext';
import { BookGraduationCapArtwork } from '../components/illustrations/BookGraduationCapArtwork';
import { PodiumTrophiesArtwork } from '../components/illustrations/PodiumTrophiesArtwork';
import type { ViewType } from '../components/Sidebar';

interface DashboardViewProps {
  onNavigate: (view: ViewType) => void;
  onCreateQuiz: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onCreateQuiz,
  showToast,
}) => {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<'Last 7 Days' | 'Last 30 Days' | 'Last 90 Days'>('Last 7 Days');
  const [timeDropdownOpen, setTimeDropdownOpen] = useState(false);

  const apiRange: '7d' | '30d' | '90d' =
    timeFilter === 'Last 30 Days' ? '30d' : timeFilter === 'Last 90 Days' ? '90d' : '7d';

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      if (!user) return;
      try {
        setLoading(true);
        const res = await fetchTeacherDashboard(apiRange);
        if (isMounted) {
          setData(res);
        }
      } catch (err: any) {
        if (isMounted) {
          showToast(err.message || 'Failed to load dashboard analytics', 'error');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [user?.id, apiRange, showToast]);

  const stats = data?.stats || {
    totalQuizzes: 0,
    totalQuizzesDelta: 0,
    totalStudents: 0,
    totalStudentsDelta: 0,
    liveSessions: 0,
    liveSessionsDelta: 0,
    totalPoints: 0,
    totalPointsDelta: 0,
  };

  const activities: any[] = data?.recentActivity || [];
  const topPerformers: any[] = data?.topPerformers || [];
  const weeklySeries: Array<{
    day: string;
    label?: string;
    accuracy: number;
    submissions?: number;
    date: string;
  }> = data?.weeklyPerformance || [];

  // Convert real MongoDB time-series data into SVG coordinates (x: 50..385, y: 20..140)
  const chartGeometry = useMemo(() => {
    const items =
      weeklySeries.length > 0
        ? weeklySeries
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => ({
            day: d,
            label: d,
            accuracy: 0,
            submissions: 0,
            date: '',
          }));

    const count = items.length;
    const xStart = 50;
    const xEnd = 385;
    const step = count > 1 ? (xEnd - xStart) / (count - 1) : 0;

    const points = items.map((pt, i) => {
      const clampedAcc = Math.max(0, Math.min(100, pt.accuracy || 0));
      const x = Math.round(xStart + i * step);
      const y = Math.round(140 - (clampedAcc / 100) * 120);
      return {
        x,
        y,
        label: pt.label || pt.day,
        val: `${clampedAcc}%`,
        submissions: pt.submissions || 0,
      };
    });

    if (points.length === 0) {
      return { points: [], linePath: '', areaPath: '' };
    }

    // Build smooth cubic Bezier curve through points
    let linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midX = Math.round((p0.x + p1.x) / 2);
      linePath += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const last = points[points.length - 1];
    const first = points[0];
    const areaPath = `${linePath} L ${last.x} 140 L ${first.x} 140 Z`;

    return { points, linePath, areaPath };
  }, [weeklySeries]);

  const handleExportQuick = async () => {
    try {
      showToast('Generating CSV report...', 'info');
      await downloadReportCSV('summary', 'overview');
      showToast('CSV report downloaded successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Unable to export overview CSV', 'error');
      onNavigate('reports');
    }
  };

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Teacher';

  return (
    <div className="space-y-6 pb-12">
      {/* ======================================================== */}
      {/* 1. CLEAN INSTITUTIONAL WELCOME BANNER                    */}
      {/* ======================================================== */}
      <div className="rounded-2xl p-6 sm:p-7 bg-gradient-to-r from-[#141724] via-[#111827] to-[#0E172A] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="text-center md:text-left space-y-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-[11px] font-bold uppercase tracking-wider text-rose-300">
            Sanjivani Arena • Think. Answer. Compete.
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-['Plus_Jakarta_Sans']">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-slate-400 max-w-lg">
            Manage your quizzes, launch live classroom competitions, and export verified PRN reports.
          </p>
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
            <button
              onClick={onCreateQuiz}
              className="px-4 py-2 rounded-xl bg-[#9F1239] hover:bg-[#881337] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Quiz</span>
            </button>
            <button
              onClick={() => onNavigate('live-sessions')}
              className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-blue-400 fill-blue-400" />
              <span>Live Sessions</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <BookGraduationCapArtwork className="w-40 h-24 sm:w-44 sm:h-28 opacity-95" />
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. FOUR COHESIVE EXECUTIVE KPI CARDS                     */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Total Quizzes */}
        <div
          onClick={() => onNavigate('my-quizzes')}
          className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] group cursor-pointer transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500/60 to-transparent" />
          <div className="flex items-start justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <FileText className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.07] text-slate-300 text-[11px] font-semibold">
              <ArrowUp className="w-3 h-3 text-rose-400" />
              <span>+{stats.totalQuizzesDelta} (7d)</span>
            </div>
          </div>

          <div className="mb-2.5">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading && !data ? '—' : stats.totalQuizzes}
            </div>
            <div className="text-xs font-medium text-slate-400 group-hover:text-white transition-colors">
              Total Quizzes
            </div>
          </div>

          <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-rose-700/80 to-rose-400/80" />
          </div>
        </div>

        {/* Card 2: Unique Students */}
        <div
          onClick={() => onNavigate('students')}
          className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] group cursor-pointer transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-500/65 to-transparent" />
          <div className="flex items-start justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.07] text-slate-300 text-[11px] font-semibold">
              <ArrowUp className="w-3 h-3 text-blue-400" />
              <span>+{stats.totalStudentsDelta} (7d)</span>
            </div>
          </div>

          <div className="mb-2.5">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading && !data ? '—' : stats.totalStudents}
            </div>
            <div className="text-xs font-medium text-slate-400 group-hover:text-white transition-colors">
              Unique Students
            </div>
          </div>

          <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-blue-700/80 to-blue-400/80" />
          </div>
        </div>

        {/* Card 3: Live Sessions */}
        <div
          onClick={() => onNavigate('live-sessions')}
          className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] group cursor-pointer transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-teal-500/65 to-transparent" />
          <div className="flex items-start justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              <Play className="w-4 h-4 fill-teal-400" />
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.07] text-slate-300 text-[11px] font-semibold">
              <ArrowUp className="w-3 h-3 text-teal-400" />
              <span>+{stats.liveSessionsDelta} (7d)</span>
            </div>
          </div>

          <div className="mb-2.5">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading && !data ? '—' : stats.liveSessions}
            </div>
            <div className="text-xs font-medium text-slate-400 group-hover:text-white transition-colors">
              Live Sessions
            </div>
          </div>

          <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-teal-700/80 to-teal-400/80" />
          </div>
        </div>

        {/* Card 4: Total Points Awarded */}
        <div
          onClick={() => onNavigate('analytics')}
          className="relative overflow-hidden rounded-2xl p-5 bg-[#111827] border border-white/[0.07] hover:border-white/[0.15] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] group cursor-pointer transition-all"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-500/60 to-transparent" />
          <div className="flex items-start justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Star className="w-4 h-4 fill-amber-400" />
            </div>
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.07] text-slate-300 text-[11px] font-semibold">
              <ArrowUp className="w-3 h-3 text-amber-400" />
              <span>+{stats.totalPointsDelta} (7d)</span>
            </div>
          </div>

          <div className="mb-2.5">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading && !data ? '—' : Number(stats.totalPoints || 0).toLocaleString()}
            </div>
            <div className="text-xs font-medium text-slate-400 group-hover:text-white transition-colors">
              Total Points
            </div>
          </div>

          <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div className="h-full w-5/6 rounded-full bg-gradient-to-r from-amber-700/80 to-amber-400/80" />
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. MIDDLE ROW: RECENT ACTIVITY & QUICK ACTIONS           */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Real Recent Activity */}
        <div className="lg:col-span-7 rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <BarChart2 className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">Recent Activity</h3>
              </div>
              <button
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {activities.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-xs text-slate-500">
                <p>No classroom activity recorded yet.</p>
                <button
                  onClick={onCreateQuiz}
                  className="text-blue-400 font-semibold hover:underline"
                >
                  Create your first quiz &rarr;
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {activities.map((act: any, idx: number) => {
                  const getIconAndColor = (type: string) => {
                    switch (type) {
                      case 'quiz_completed':
                        return { icon: Trophy, bg: 'bg-amber-500/15 text-amber-400' };
                      case 'student_joined':
                        return { icon: UserPlus, bg: 'bg-blue-500/15 text-blue-400' };
                      case 'quiz_created':
                        return { icon: CheckCircle2, bg: 'bg-teal-500/15 text-teal-400' };
                      default:
                        return { icon: Play, bg: 'bg-rose-500/15 text-rose-400' };
                    }
                  };

                  const getBadgeStyle = (color: string) => {
                    switch (color) {
                      case 'emerald':
                        return 'bg-teal-500/10 text-teal-300 border-teal-500/25';
                      case 'blue':
                        return 'bg-blue-500/10 text-blue-300 border-blue-500/25';
                      case 'purple':
                        return 'bg-rose-500/10 text-rose-300 border-rose-500/25';
                      default:
                        return 'bg-amber-500/10 text-amber-300 border-amber-500/25';
                    }
                  };

                  const { icon: ActIcon, bg } = getIconAndColor(act.type);
                  const target =
                    act.type === 'quiz_completed'
                      ? 'reports'
                      : act.type === 'student_joined'
                      ? 'live-sessions'
                      : 'my-quizzes';

                  return (
                    <div
                      key={act.id || idx}
                      className="flex items-center justify-between gap-3 py-2.5 px-2 rounded-lg hover:bg-white/[0.04] transition-colors group cursor-pointer"
                      onClick={() => onNavigate(target)}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center flex-shrink-0`}>
                          <ActIcon className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300 transition-colors">
                            {act.description || act.title}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-[11px] text-[#64748B]">{act.timeAgo}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getBadgeStyle(
                            act.badgeColor
                          )} min-w-[52px] text-center`}
                        >
                          {act.badgeText}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Actions */}
        <div className="lg:col-span-5 rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <Zap className="w-5 h-5 text-blue-400" />
              <h3 className="text-base font-bold text-white">Quick Actions</h3>
            </div>
            <button
              onClick={() => onNavigate('my-quizzes')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={onCreateQuiz}
              className="p-4 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-rose-500/35 text-center flex flex-col items-center justify-center gap-2 group transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-white">Create Quiz</span>
            </button>

            <button
              onClick={() => onNavigate('live-sessions')}
              className="p-4 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-teal-500/35 text-center flex flex-col items-center justify-center gap-2 group transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-teal-500/10 text-teal-400 flex items-center justify-center">
                <Play className="w-4 h-4 fill-teal-400" />
              </div>
              <span className="text-xs font-semibold text-white">Start Live Quiz</span>
            </button>

            <button
              onClick={() => onNavigate('analytics')}
              className="p-4 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-blue-500/35 text-center flex flex-col items-center justify-center gap-2 group transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center">
                <BarChart2 className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-white">View Analytics</span>
            </button>
          </div>

          <button
            onClick={handleExportQuick}
            className="w-full py-3 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-white font-bold text-sm flex items-center justify-between transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Download className="w-4 h-4" />
              <span>Export Reports (CSV)</span>
            </div>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. BOTTOM ROW: REAL PERFORMANCE CHART & TOP PERFORMERS   */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Quiz Performance Chart (computed strictly from DB submissions) */}
        <div className="lg:col-span-6 rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 pb-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 text-blue-400" />
              <h3 className="text-base font-bold text-white">Quiz Accuracy Trend</h3>
            </div>

            <div className="relative">
              <button
                onClick={() => setTimeDropdownOpen((prev) => !prev)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs font-semibold text-white hover:border-blue-500/40 transition-colors"
              >
                <span>{timeFilter}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {timeDropdownOpen && (
                <div className="absolute right-0 mt-1 w-36 rounded-xl bg-[#111827] border border-white/[0.08] shadow-2xl p-1 z-30">
                  {(['Last 7 Days', 'Last 30 Days', 'Last 90 Days'] as const).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => {
                        setTimeFilter(opt);
                        setTimeDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="relative h-48 w-full pt-2">
            <svg viewBox="0 0 400 160" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="accuracyArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="accuracyLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#60A5FA" />
                </linearGradient>
              </defs>

              {[0, 25, 50, 75, 100].map((val) => {
                const y = 140 - (val / 100) * 120;
                return (
                  <g key={val}>
                    <line x1="40" y1={y} x2="390" y2={y} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />
                    <text x="32" y={y + 3} textAnchor="end" fill="#64748B" fontSize="10" fontWeight="500">
                      {val}%
                    </text>
                  </g>
                );
              })}

              {chartGeometry.areaPath && (
                <path
                  d={chartGeometry.areaPath}
                  fill="url(#accuracyArea)"
                  className="transition-all duration-500 ease-in-out"
                />
              )}

              {chartGeometry.linePath && (
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="url(#accuracyLine)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="transition-all duration-500 ease-in-out"
                />
              )}

              {chartGeometry.points.map((pt, i) => (
                <g key={`${timeFilter}_${i}`}>
                  {pt.submissions > 0 && (
                    <circle cx={pt.x} cy={pt.y} r="6" fill="#3B82F6" opacity="0.28" />
                  )}
                  <circle cx={pt.x} cy={pt.y} r="3.5" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="2.5" />
                  <title>{`${pt.label}: ${pt.val} (${pt.submissions} submissions)`}</title>
                </g>
              ))}

              {chartGeometry.points.map((pt, i) => (
                <text
                  key={`${timeFilter}_lbl_${i}`}
                  x={pt.x}
                  y="155"
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
                  fontWeight="600"
                >
                  {pt.label}
                </text>
              ))}
            </svg>
          </div>
        </div>

        {/* Right: Real Top Performers */}
        <div className="lg:col-span-6 rounded-2xl p-5 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4 pb-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-white">Top Performers</h3>
            </div>
            <button
              onClick={() => onNavigate('students')}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 space-y-3.5">
              {topPerformers.length === 0 ? (
                <div className="py-8 text-xs text-slate-500 text-center">
                  Top scorers will appear here after students join your live quizzes.
                </div>
              ) : (
                topPerformers.slice(0, 3).map((student: any, idx: number) => {
                  const medalColors = [
                    'bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950',
                    'bg-gradient-to-tr from-slate-300 to-white text-slate-950',
                    'bg-gradient-to-tr from-amber-700 to-orange-400 text-white',
                  ];

                  return (
                    <div
                      key={student.studentId || idx}
                      className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-colors group cursor-pointer"
                      onClick={() => onNavigate('students')}
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <span className="text-xs font-black text-white w-3 text-center">{idx + 1}</span>
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-[11px] shadow-sm flex-shrink-0 ${
                            medalColors[idx] || 'bg-slate-700 text-white'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300 transition-colors">
                            {student.name}
                          </div>
                          <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden mt-1">
                            <div
                              className="h-full bg-gradient-to-r from-blue-600 to-sky-400 rounded-full transition-all duration-500"
                              style={{ width: `${student.progressPercent || 50}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs font-bold text-white whitespace-nowrap">
                          {student.points} pts
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="sm:col-span-5 flex items-center justify-center pt-2 sm:pt-0">
              <PodiumTrophiesArtwork className="w-44 h-32" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
