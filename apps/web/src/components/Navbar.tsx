import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, Plus, Sparkles, BarChart3, Layers, Smartphone, LayoutDashboard } from 'lucide-react';

interface NavbarProps {
  currentView?: string;
  onNavigateView?: (view: 'dashboard' | 'analytics' | 'student-dashboard' | 'student' | 'landing') => void;
  onCreateQuiz?: () => void;
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
  onJoinQuiz?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView = 'landing',
  onNavigateView,
  onCreateQuiz,
  onOpenLogin,
  onOpenRegister,
  onJoinQuiz,
}) => {
  const { user, logout } = useAuth();

  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div
          onClick={() => {
            if (user?.role === 'teacher') onNavigateView?.('dashboard');
            else if (user?.role === 'student') onNavigateView?.('student-dashboard');
            else onNavigateView?.('landing');
          }}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              ClassQuiz
            </h1>
            <p className="text-[10px] text-slate-400 leading-none">Play. Answer. Compete. Win.</p>
          </div>
        </div>

        {/* Center Nav for Logged In Users */}
        {user && (
          <nav className="hidden md:flex items-center gap-1 bg-slate-950/60 p-1 rounded-2xl border border-slate-800/80">
            {user.role === 'teacher' ? (
              <>
                <button
                  onClick={() => onNavigateView?.('dashboard')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    currentView === 'dashboard'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Quizzes</span>
                </button>
                <button
                  onClick={() => onNavigateView?.('analytics')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    currentView === 'analytics'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Analytics & Reports</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onNavigateView?.('student-dashboard')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    currentView === 'student-dashboard'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>My Dashboard</span>
                </button>
                <button
                  onClick={() => onNavigateView?.('student')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    currentView === 'student'
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Join Live Quiz</span>
                </button>
              </>
            )}
          </nav>
        )}

        {/* Right Actions */}
        {user ? (
          <div className="flex items-center gap-4">
            {user.role === 'teacher' && onCreateQuiz && (
              <button
                onClick={onCreateQuiz}
                className="hidden sm:flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Create Quiz</span>
              </button>
            )}

            <div className="flex items-center gap-3 pl-2 border-l border-slate-800">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-semibold text-white leading-tight">{user.name}</p>
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-purple-500/20 text-purple-300">
                  {user.role}
                </span>
              </div>

              <button
                onClick={logout}
                title="Logout"
                className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-xl transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {onJoinQuiz && (
              <button
                onClick={onJoinQuiz}
                className="text-xs font-semibold px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all border border-slate-700"
              >
                Join Live Room
              </button>
            )}
            {onOpenRegister && (
              <button
                onClick={onOpenRegister}
                className="text-xs font-semibold px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all border border-slate-700"
              >
                Register
              </button>
            )}
            {onOpenLogin && (
              <button
                onClick={onOpenLogin}
                className="text-xs font-bold px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-md shadow-emerald-500/10"
              >
                Sign In
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
