import React from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Radio,
  TrendingUp,
  FileText,
  Users,
  Settings,
  HelpCircle,
  Trophy,
  ArrowRight,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type ViewType =
  | 'dashboard'
  | 'my-quizzes'
  | 'live-sessions'
  | 'analytics'
  | 'reports'
  | 'students'
  | 'settings'
  | 'help'
  | 'builder'
  | 'lobby'
  | 'projector'
  | 'student';

interface SidebarProps {
  currentView: ViewType;
  onNavigate: (view: ViewType) => void;
  onCreateQuiz: () => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  onCreateQuiz,
  showToast,
}) => {
  const { user, logout } = useAuth();

  const navItems = [
    { id: 'dashboard' as ViewType, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'my-quizzes' as ViewType, label: 'My Quizzes', icon: BookOpen },
    { id: 'live-sessions' as ViewType, label: 'Live Sessions', icon: Radio },
    { id: 'analytics' as ViewType, label: 'Analytics', icon: TrendingUp },
    { id: 'reports' as ViewType, label: 'Reports', icon: FileText },
    { id: 'students' as ViewType, label: 'Students', icon: Users },
    { id: 'settings' as ViewType, label: 'Settings', icon: Settings },
    { id: 'help' as ViewType, label: 'Help & Support', icon: HelpCircle },
  ];

  const handleLogout = async () => {
    await logout();
    showToast?.('Signed out successfully', 'info');
  };

  return (
    <aside className="w-64 flex-shrink-0 bg-[#090F1D] border-r border-white/[0.06] flex flex-col justify-between h-screen sticky top-0 p-4 select-none relative z-20 overflow-y-auto">
      {/* Top Branding & Navigation */}
      <div className="space-y-4">
        {/* Institutional Logo and Brand */}
        <div
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-3 px-2 py-1 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0">
            <img
              src="/brand/sanjivani-logo.png"
              alt="Sanjivani Arena"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight text-white leading-tight truncate">
              Sanjivani <span className="text-rose-400">Arena</span>
            </div>
            <div className="text-[10px] font-medium text-slate-400 truncate">
              Think. Answer. Compete.
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs transition-colors text-left ${
                  isActive
                    ? 'bg-white/[0.06] text-white border-l-2 border-rose-500/80 font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border-l-2 border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? 'text-rose-400' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Action Card & Profile */}
      <div className="space-y-3 pt-2">
        <div className="rounded-2xl p-3.5 bg-white/[0.02] border border-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] text-center space-y-2">
          <div className="w-8 h-8 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto">
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white">Launch New Quiz</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Build questions and host a live arena.
            </p>
          </div>
          <button
            onClick={onCreateQuiz}
            className="w-full py-2 px-3 rounded-xl bg-[#9F1239] hover:bg-[#881337] text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm"
          >
            <span>Create Quiz</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Authenticated Teacher Profile Footer */}
        <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
          <div
            onClick={() => onNavigate('settings')}
            className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 group"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-sky-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'T'}
            </div>
            <div className="truncate">
              <div className="text-xs font-semibold text-white truncate group-hover:text-blue-300 transition-colors">
                {user?.name || 'Faculty'}
              </div>
              <div className="text-[10px] text-slate-400 capitalize">
                {user?.role || 'Teacher'}
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors ml-1"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
