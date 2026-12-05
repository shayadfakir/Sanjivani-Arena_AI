import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  CheckCircle2,
  UserCheck,
  Trophy,
  LogOut,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchTeacherDashboard } from '../api/analytics';
import type { ViewType } from './Sidebar';

interface TopNavProps {
  onSearch?: (term: string) => void;
  onNavigate: (view: ViewType) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  targetView: ViewType;
  type: string;
}

export const TopNav: React.FC<TopNavProps> = ({
  onSearch,
  onNavigate,
  showToast,
}) => {
  const { user, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`classquiz_read_notifs_${user?.id || 'anon'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Sync read IDs storage key when user changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`classquiz_read_notifs_${user?.id || 'anon'}`);
      setReadIds(saved ? JSON.parse(saved) : []);
    } catch {
      setReadIds([]);
    }
  }, [user?.id]);

  // Load real recent activity notifications from MongoDB
  useEffect(() => {
    let active = true;
    if (!user) return;
    fetchTeacherDashboard('7d')
      .then((res) => {
        if (!active || !Array.isArray(res?.recentActivity)) return;
        const mapped: NotificationItem[] = res.recentActivity.slice(0, 5).map((act: any) => ({
          id: act.id,
          title: act.title || 'Update',
          desc: act.description || '',
          time: act.timeAgo || 'Recently',
          type: act.type,
          targetView:
            act.type === 'quiz_completed'
              ? 'reports'
              : act.type === 'student_joined'
              ? 'live-sessions'
              : 'my-quizzes',
        }));
        setItems(mapped);
      })
      .catch(() => {
        // Silent
      });
    return () => {
      active = false;
    };
  }, [user]);

  // Ctrl + K shortcut to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const persistReadIds = (ids: string[]) => {
    setReadIds(ids);
    try {
      localStorage.setItem(`classquiz_read_notifs_${user?.id || 'anon'}`, JSON.stringify(ids));
    } catch {
      // Ignore storage error
    }
  };

  const unreadCount = items.filter((n) => !readIds.includes(n.id)).length;

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchTerm(val);
    if (onSearch) onSearch(val);
  };

  const handleSignOut = async () => {
    setProfileOpen(false);
    await logout();
    showToast?.('Signed out successfully', 'info');
  };

  return (
    <header className="h-18 px-6 py-3.5 bg-[#0B1120]/95 backdrop-blur-md border-b border-white/[0.06] flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Search Bar */}
      <div className="flex-1 max-w-xl relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-500 absolute left-4 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder="Search quizzes, sessions...   (Ctrl + K)"
            className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-[#111827]/80 border border-white/[0.07] text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/70 transition-colors"
          />
        </div>
      </div>

      {/* Right Controls: Online Status, Notifications, Avatar */}
      <div className="flex items-center gap-4 sm:gap-5">
        {/* Live Online Indicator */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold select-none">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Online</span>
        </div>

        {/* Notification Bell */}
        <div className="relative" ref={notificationsRef}>
          <button
            onClick={() => setNotificationsOpen((prev) => !prev)}
            className="relative p-2.5 rounded-xl bg-[#111827] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-[10px] font-bold text-white flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#111827] border border-white/[0.08] shadow-2xl p-4 space-y-3 z-50">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white">Recent Activity</span>
                {unreadCount > 0 && (
                  <button
                    onClick={() => persistReadIds(items.map((n) => n.id))}
                    className="text-[11px] text-blue-400 hover:underline cursor-pointer"
                  >
                    Mark all as read
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#64748B]">
                  No recent classroom activity yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {items.map((n) => {
                    const isRead = readIds.includes(n.id);
                    const Icon =
                      n.type === 'quiz_completed'
                        ? Trophy
                        : n.type === 'student_joined'
                        ? UserCheck
                        : CheckCircle2;
                    const color =
                      n.type === 'quiz_completed'
                        ? 'text-amber-400 bg-amber-500/10'
                        : n.type === 'student_joined'
                        ? 'text-blue-400 bg-blue-500/10'
                        : 'text-emerald-400 bg-emerald-500/10';

                    return (
                      <div
                        key={n.id}
                        onClick={() => {
                          if (!isRead) persistReadIds([...readIds, n.id]);
                          setNotificationsOpen(false);
                          onNavigate(n.targetView);
                        }}
                        className={`flex items-start gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer group ${
                          !isRead ? 'bg-white/[0.03]' : ''
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${color} flex-shrink-0 mt-0.5`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white group-hover:text-blue-300 transition-colors flex items-center justify-between">
                            <span>{n.title}</span>
                            {!isRead && <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] line-clamp-1">{n.desc}</div>
                          <div className="text-[10px] text-[#64748B] mt-0.5">{n.time}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Avatar & Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen((prev) => !prev)}
            className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-sky-500 hover:opacity-95 flex items-center justify-center text-white font-bold text-sm cursor-pointer transition-opacity"
            title={user?.name || 'Account Menu'}
          >
            {user?.name?.charAt(0).toUpperCase() || 'T'}
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#111827] border border-white/[0.08] shadow-2xl p-2 z-50">
              <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                <div className="text-xs font-bold text-white truncate">{user?.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{user?.email}</div>
              </div>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-white/[0.05] transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-blue-400" />
                <span>Account Settings</span>
              </button>
              <div className="my-1 border-t border-slate-800" />
              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
