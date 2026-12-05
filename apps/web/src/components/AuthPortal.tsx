import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Sparkles,
  CheckCircle2,
  Trophy,
  Zap,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';

interface AuthPortalProps {
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({ showToast }) => {
  const { login } = useAuth();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        showToast('Signed in to Sanjivani Arena!', 'success');
      } else if (mode === 'forgot') {
        await apiRequest('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setSuccessMsg('If an account exists for that email, recovery instructions have been sent.');
        showToast('Reset instructions sent', 'info');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoTeacherLogin = async () => {
    setError(null);
    setSuccessMsg(null);
    setEmail('teacher@classquiz.com');
    setPassword('TeacherPass123!');
    setMode('login');
    setLoading(true);
    try {
      await login('teacher@classquiz.com', 'TeacherPass123!');
      showToast('Signed in as Demo Faculty!', 'success');
    } catch (err: any) {
      setError(err.message || 'Demo login failed — ensure MongoDB and seed data are running');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center px-4 py-10 font-['Plus_Jakarta_Sans']">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left: Clean Institutional Showcase */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-md border border-slate-200 flex items-center justify-center shrink-0">
              <img
                src="/brand/sanjivani-logo.png"
                alt="Sanjivani Group of Institutes"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400">
                Sanjivani College of Engineering
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                SANJIVANI <span className="text-rose-400">ARENA</span>
              </h1>
              <p className="text-sm font-medium text-slate-300 mt-0.5">
                Think. Answer. Compete.
              </p>
            </div>
          </div>

          {/* Clean Campus Showcase Cards */}
          <div className="grid grid-cols-2 gap-3.5">
            <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 aspect-[16/10]">
              <img
                src="/brand/campus-amphitheatre.jpg"
                alt="Sanjivani Campus"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent p-3">
                <span className="text-xs font-semibold text-white">Campus Learning Commons</span>
              </div>
            </div>

            <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 aspect-[16/10]">
              <img
                src="/brand/campus-gate.jpg"
                alt="Sanjivani Group of Institutes Entrance"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent p-3">
                <span className="text-xs font-semibold text-white">Sanjivani Group of Institutes</span>
              </div>
            </div>
          </div>

          {/* 3 Clean Feature Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#111827]/90 border border-white/[0.07] p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">Engaging Quizzes</div>
                <div className="text-[11px] text-slate-400">Make learning active</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#111827]/90 border border-white/[0.07] p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">Live Competitions</div>
                <div className="text-[11px] text-slate-400">Real-time classroom sync</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#111827]/90 border border-white/[0.07] p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">Smart Analytics</div>
                <div className="text-[11px] text-slate-400">Instant CSV & PRN grades</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Clean Faculty Sign In Card */}
        <div className="lg:col-span-5 bg-[#111827] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Educator Console
            </span>
            <h2 className="text-2xl font-bold text-white mt-0.5">
              {mode === 'forgot' ? 'Reset Password' : 'Teacher Sign In'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {mode === 'forgot'
                ? 'Enter your faculty email to receive reset instructions.'
                : 'Sign in to create quizzes, launch live arenas, and export reports.'}
            </p>
          </div>

          {error && (
            <div className="p-3 text-xs bg-rose-950/60 border border-rose-500/40 text-rose-200 rounded-xl">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 text-xs bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  placeholder="e.g. teacher@classquiz.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/70"
                  required
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="text-[11px] text-blue-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#0B1120] border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/70"
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#9F1239] hover:bg-[#881337] text-white font-bold text-sm rounded-xl transition-colors shadow-sm disabled:opacity-50"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'forgot'
                ? 'Send Reset Link'
                : 'Sign In to Dashboard'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800 flex flex-col items-center gap-3">
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="text-xs text-rose-400 font-semibold hover:underline"
              >
                &larr; Back to Sign In
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDemoTeacherLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick Sign In with Demo Faculty Account</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
