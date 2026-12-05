import { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar, type ViewType } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { AuthPortal } from './components/AuthPortal';

// Pages & Views
import { DashboardView } from './pages/DashboardView';
import { MyQuizzesView } from './pages/MyQuizzesView';
import { LiveSessionsView } from './pages/LiveSessionsView';
import { StudentsView } from './pages/StudentsView';
import { ReportsView } from './pages/ReportsView';
import { SettingsView } from './pages/SettingsView';
import { HelpView } from './pages/HelpView';
import { QuizBuilderPage } from './pages/QuizBuilderPage';
import { TeacherLobbyPage } from './pages/TeacherLobbyPage';
import { ProjectorDisplayPage } from './pages/ProjectorDisplayPage';
import { StudentPlayPage } from './pages/StudentPlayPage';
import { TeacherAnalyticsView } from './components/TeacherAnalyticsView';

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [displayToken, setDisplayToken] = useState<string | undefined>(undefined);
  const [roomCodeParam, setRoomCodeParam] = useState<string>('');
  const [globalSearchTerm, setGlobalSearchTerm] = useState<string>('');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToasts((prev) => {
      if (prev.some((t) => t.message === message)) return prev;
      const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      return [...prev, { id, message, type }];
    });
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // URL Path routing
  useEffect(() => {
    const syncRoute = () => {
      const path = window.location.pathname;
      const urlParams = new URLSearchParams(window.location.search);

      if (path.startsWith('/projector/')) {
        const sId = path.replace('/projector/', '').split('/')[0];
        const token = urlParams.get('token') || undefined;
        setActiveSessionId(sId);
        setDisplayToken(token);
        setCurrentView('projector');
      } else if (path.startsWith('/student/play/') || path === '/play') {
        const code = urlParams.get('code') || '';
        setActiveSessionId(null);
        setRoomCodeParam(code.toUpperCase());
        setCurrentView('student');
      } else if (path.startsWith('/session/') && path.endsWith('/lobby')) {
        const sId = path.split('/')[2];
        setActiveSessionId(sId);
        setCurrentView('lobby');
      }
    };

    syncRoute();
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  // Handle Fullscreen Projector Route (Public via displayToken)
  if (currentView === 'projector' && activeSessionId) {
    return <ProjectorDisplayPage sessionId={activeSessionId} token={displayToken} />;
  }

  // Handle Student Fast Join Interface (Public - opened directly via shared link /play?code=...)
  if (currentView === 'student') {
    return (
      <>
        <StudentPlayPage initialRoomCode={roomCodeParam} />
        <ToastContainer toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  // Auth loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col items-center justify-center gap-4 font-['Plus_Jakarta_Sans']">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-slate-400">Loading Sanjivani Arena...</p>
      </div>
    );
  }

  // Teacher Login / Registration Gate (Teacher Sign In only - no student join on this page)
  if (!isAuthenticated) {
    return (
      <>
        <AuthPortal showToast={showToast} />
        <ToastContainer toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  // Full Authenticated Teacher Console Experience
  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex font-['Plus_Jakarta_Sans']">
      {/* Left Sidebar */}
      <Sidebar
        currentView={currentView}
        onNavigate={(view) => setCurrentView(view)}
        onCreateQuiz={() => {
          setEditingQuizId(null);
          setCurrentView('builder');
        }}
        showToast={showToast}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Navigation Bar */}
        <TopNav
          onNavigate={(view) => setCurrentView(view)}
          onSearch={(term) => {
            setGlobalSearchTerm(term);
            if (term && currentView !== 'my-quizzes') {
              setCurrentView('my-quizzes');
            }
          }}
          showToast={showToast}
        />

        {/* View Switcher Container */}
        <main className="flex-1 p-6 sm:p-8 overflow-y-auto max-w-[1600px] w-full mx-auto">
          {currentView === 'dashboard' && (
            <DashboardView
              onNavigate={(view) => setCurrentView(view)}
              onCreateQuiz={() => {
                setEditingQuizId(null);
                setCurrentView('builder');
              }}
              showToast={showToast}
            />
          )}

          {currentView === 'my-quizzes' && (
            <MyQuizzesView
              initialSearchTerm={globalSearchTerm}
              onNavigate={(view: any) => setCurrentView(view)}
              onCreateQuiz={() => {
                setEditingQuizId(null);
                setCurrentView('builder');
              }}
              onEditQuiz={(id) => {
                setEditingQuizId(id);
                setCurrentView('builder');
              }}
              onStartSession={(sId) => {
                setActiveSessionId(sId);
                setCurrentView('lobby');
              }}
              showToast={showToast}
            />
          )}

          {currentView === 'live-sessions' && (
            <LiveSessionsView
              onNavigate={(view) => setCurrentView(view)}
              onOpenLobby={(sId) => {
                setActiveSessionId(sId);
                setCurrentView('lobby');
              }}
              onOpenProjector={(sId, token) => {
                window.open(`/projector/${sId}${token ? `?token=${encodeURIComponent(token)}` : ''}`, '_blank');
              }}
              showToast={showToast}
            />
          )}

          {currentView === 'analytics' && (
            <TeacherAnalyticsView showToast={showToast} />
          )}

          {currentView === 'reports' && (
            <ReportsView
              onNavigate={(view) => setCurrentView(view)}
              showToast={showToast}
            />
          )}

          {currentView === 'students' && (
            <StudentsView showToast={showToast} />
          )}

          {currentView === 'settings' && (
            <SettingsView showToast={showToast} />
          )}

          {currentView === 'help' && (
            <HelpView onNavigate={(view: any) => setCurrentView(view)} />
          )}

          {currentView === 'builder' && (
            <QuizBuilderPage
              quizId={editingQuizId}
              onBack={() => setCurrentView('my-quizzes')}
              showToast={showToast}
            />
          )}

          {currentView === 'lobby' && activeSessionId && (
            <TeacherLobbyPage
              sessionId={activeSessionId}
              onBack={() => setCurrentView('live-sessions')}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={removeToast} />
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
