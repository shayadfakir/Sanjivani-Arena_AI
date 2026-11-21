import { useEffect, useState } from 'react';
import { env } from './config/env';
import { Activity, CheckCircle2, AlertCircle, Laptop, Tv, Smartphone } from 'lucide-react';

interface HealthData {
  status: string;
  uptimeSeconds: number;
  memory: {
    heapUsedMB: number;
  };
  version: string;
}

export function App() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${env.VITE_API_URL}/api/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: HealthData) => {
        setHealth(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen flex flex-col justify-between p-6 max-w-5xl mx-auto">
      <header className="flex items-center justify-between py-6 border-b border-slate-800">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            ClassQuiz
          </h1>
          <p className="text-slate-400 text-sm mt-1">Play. Answer. Compete. Win.</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-800/80 px-4 py-2 rounded-full border border-slate-700">
          <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-slate-300">Phase 1 Monorepo Active</span>
        </div>
      </header>

      <main className="my-12 space-y-10">
        <section className="text-center space-y-4">
          <h2 className="text-4xl md:text-5xl font-black text-white">
            Real-Time Classroom Quizzes Built for <span className="text-emerald-400">50+ Students</span>
          </h2>
          <p className="text-slate-300 max-w-2xl mx-auto text-base md:text-lg">
            High-contrast projector display, teacher live control panel, and tamper-resistant color-only buttons on student mobile phones.
          </p>
        </section>

        {/* 3 Core Roles Architecture */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-6 space-y-3">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Laptop className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Teacher Console</h3>
            <p className="text-sm text-slate-400">
              Manage quizzes, start real-time sessions, monitor submission burst rates, and trigger question transitions.
            </p>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-6 space-y-3">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <Tv className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Classroom Projector</h3>
            <p className="text-sm text-slate-400">
              Large-font fullscreen view showing live timer, options matching button colors, answer reveal, and top 10 leaderboard.
            </p>
          </div>

          <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl p-6 space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Smartphone className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Student Mobile UI</h3>
            <p className="text-sm text-slate-400">
              Zero answer text exposure. 4 massive color buttons (Red, Blue, Yellow, Green) with atomic server-enforced submissions.
            </p>
          </div>
        </section>

        {/* System Health Check Status */}
        <section className="bg-slate-800/30 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {loading ? (
              <div className="w-5 h-5 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
            ) : error ? (
              <AlertCircle className="w-5 h-5 text-amber-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            )}
            <div>
              <p className="text-sm font-semibold text-white">
                API Service Status: {loading ? 'Checking...' : error ? 'Offline / Connecting' : 'Online & Healthy'}
              </p>
              <p className="text-xs text-slate-400">
                Connected to {env.VITE_API_URL}
              </p>
            </div>
          </div>

          {health && (
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span>Uptime: <strong className="text-slate-200">{health.uptimeSeconds}s</strong></span>
              <span>Memory: <strong className="text-slate-200">{health.memory.heapUsedMB} MB</strong></span>
              <span>Version: <strong className="text-slate-200">{health.version}</strong></span>
            </div>
          )}
        </section>
      </main>

      <footer className="py-6 border-t border-slate-800 text-center text-xs text-slate-500">
        ClassQuiz Production Engine • Phase 0 & Phase 1 Verified
      </footer>
    </div>
  );
}
export default App;
