import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { AuthModal } from './components/AuthModal';
import { DashboardPage } from './pages/DashboardPage';
import { QuizBuilderPage } from './pages/QuizBuilderPage';
import { TeacherLobbyPage } from './pages/TeacherLobbyPage';
import { ProjectorDisplayPage } from './pages/ProjectorDisplayPage';
import { StudentPlayPage } from './pages/StudentPlayPage';
import { TeacherAnalyticsView } from './components/TeacherAnalyticsView';
import { StudentDashboardView } from './components/StudentDashboardView';
import { Laptop, Tv, Smartphone, Sparkles } from 'lucide-react';

function AppContent() {
  const { user } = useAuth();
  const [currentView, setCurrentView] = useState<
    'landing' | 'dashboard' | 'analytics' | 'student-dashboard' | 'builder' | 'lobby' | 'projector' | 'student'
  >('landing');
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [displayToken, setDisplayToken] = useState<string | undefined>(undefined);
  const [roomCodeParam, setRoomCodeParam] = useState<string>('');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Parse Initial URL Route
  useEffect(() => {
    const path = window.location.pathname;
    const urlParams = new URLSearchParams(window.location.search);

    if (path.startsWith('/projector/')) {
      const sId = path.replace('/projector/', '').split('/')[0];
      const token = urlParams.get('token') || undefined;
      setActiveSessionId(sId);
      setDisplayToken(token);
      setCurrentView('projector');
    } else if (path.startsWith('/student/play/')) {
      const sId = path.replace('/student/play/', '').split('/')[0];
      const code = urlParams.get('code') || '';
      setActiveSessionId(sId);
      setRoomCodeParam(code);
      setCurrentView('student');
    } else if (path === '/play') {
      const code = urlParams.get('code') || '';
      setRoomCodeParam(code);
      setCurrentView('student');
    } else if (path.startsWith('/session/') && path.endsWith('/lobby')) {
      const sId = path.split('/')[2];
      setActiveSessionId(sId);
      setCurrentView('lobby');
    } else if (user) {
      if (user.role === 'teacher') {
        setCurrentView('dashboard');
      } else {
        setCurrentView('student-dashboard');
      }
    }
  }, [user]);

  // Handle Dedicated Full-Screen Projector Route
  if (currentView === 'projector' && activeSessionId) {
    return <ProjectorDisplayPage sessionId={activeSessionId} token={displayToken} />;
  }

  // Handle Dedicated Smartphone Student Interface
  if (currentView === 'student') {
    return (
      <>
        <StudentPlayPage
          initialSessionId={activeSessionId || undefined}
          initialRoomCode={roomCodeParam}
        />
        <ToastContainer toasts={toasts} onDismiss={removeToast} />
        <AuthModal
          isOpen={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          showToast={showToast}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Navbar
        currentView={currentView}
        onNavigateView={(view) => setCurrentView(view)}
        onOpenLogin={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onOpenRegister={() => {
          setAuthModalMode('register');
          setAuthModalOpen(true);
        }}
        onCreateQuiz={() => {
          setEditingQuizId(null);
          setCurrentView('builder');
        }}
        onJoinQuiz={() => setCurrentView('student')}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {currentView === 'dashboard' && (
          <DashboardPage
            onCreateQuiz={() => {
              setEditingQuizId(null);
              setCurrentView('builder');
            }}
            onEditQuiz={(quizId) => {
              setEditingQuizId(quizId);
              setCurrentView('builder');
            }}
            showToast={showToast}
          />
        )}

        {currentView === 'analytics' && (
          <TeacherAnalyticsView showToast={showToast} />
        )}

        {currentView === 'student-dashboard' && (
          <StudentDashboardView
            onJoinQuiz={() => setCurrentView('student')}
            showToast={showToast}
          />
        )}

        {currentView === 'builder' && (
          <QuizBuilderPage
            quizId={editingQuizId}
            onBack={() => setCurrentView('dashboard')}
            showToast={showToast}
          />
        )}

        {currentView === 'lobby' && activeSessionId && (
          <TeacherLobbyPage
            sessionId={activeSessionId}
            onBack={() => setCurrentView('dashboard')}
            showToast={showToast}
          />
        )}

        {currentView === 'landing' && (
          <div className="space-y-16 py-8">
            <section className="text-center space-y-6 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Phase 8 Ready • Live Telemetry & SaaS Analytics Active</span>
              </div>
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
                Play. Answer. Compete.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
                  Win.
                </span>
              </h1>
              <p className="text-slate-400 text-lg sm:text-xl leading-relaxed">
                Production-quality live classroom quiz app engineered for 50+ simultaneous students.
                Full-screen classroom projector, server-authoritative timer, and rich real-time analytics.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
                <button
                  onClick={() => setCurrentView('student')}
                  className="px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 text-slate-950 font-black text-lg transition-all shadow-xl shadow-emerald-500/20 active:scale-95 flex items-center gap-2"
                >
                  <Smartphone className="w-5 h-5" />
                  <span>Join Live Quiz as Student</span>
                </button>
                <button
                  onClick={() => {
                    if (user) {
                      setCurrentView(user.role === 'teacher' ? 'dashboard' : 'student-dashboard');
                    } else {
                      setAuthModalMode('login');
                      setAuthModalOpen(true);
                    }
                  }}
                  className="px-8 py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-lg border border-slate-700 transition-all shadow-lg active:scale-95 flex items-center gap-2"
                >
                  <Laptop className="w-5 h-5 text-indigo-400" />
                  <span>Teacher Console</span>
                </button>
              </div>
            </section>

            {/* 3 Core Roles Overview */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <Laptop className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">Teacher Console & Analytics</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Manage 4-option quizzes, launch live sessions with 6-char PINs, and view deep analytics with question difficulty insights and CSV exports.
                </p>
              </div>

              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                  <Tv className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">Classroom Projector</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  High-contrast dark display with large question text, live countdown timer, 4 color cards, and live Top 10 leaderboard.
                </p>
              </div>

              <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Smartphone className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">Anti-Cheating Mobile UI</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Students see only 4 colored buttons (Red, Blue, Yellow, Green). Zero question or option text is ever transmitted to phone sockets.
                </p>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        ClassQuiz Monorepo • Built for 50+ Concurrent Classroom Students
      </footer>

      <ToastContainer toasts={toasts} onDismiss={removeToast} />
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        showToast={showToast}
      />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
export default App;
