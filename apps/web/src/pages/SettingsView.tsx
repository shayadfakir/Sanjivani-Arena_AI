import React, { useState, useEffect } from 'react';
import {
  Settings,
  User,
  Shield,
  Sliders,
  Save,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SettingsViewProps {
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ showToast }) => {
  const { user, updateProfile, changePassword } = useAuth();

  // Profile Form
  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Sync name whenever user loads/updates
  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user?.name]);

  // Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const prefsKey = `classquiz_prefs_${user?.id || 'default'}`;

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(prefsKey);
      return saved ? JSON.parse(saved).soundEnabled ?? true : true;
    } catch {
      return true;
    }
  });

  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(prefsKey);
      return saved ? JSON.parse(saved).notificationsEnabled ?? true : true;
    } catch {
      return true;
    }
  });

  const savePreferences = (nextSound: boolean, nextNotifs: boolean, label: string) => {
    setSoundEnabled(nextSound);
    setNotificationsEnabled(nextNotifs);
    try {
      localStorage.setItem(
        prefsKey,
        JSON.stringify({ soundEnabled: nextSound, notificationsEnabled: nextNotifs })
      );
      showToast(label, 'success');
    } catch {
      showToast('Failed to save preference locally', 'error');
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Name cannot be empty', 'error');
      return;
    }
    try {
      setSavingProfile(true);
      await updateProfile(name);
      showToast('Profile updated successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match', 'error');
      return;
    }
    try {
      setSavingPassword(true);
      await changePassword(currentPassword, newPassword);
      showToast('Password updated successfully', 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      showToast(err.message || 'Failed to change password', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl pb-12">
      {/* Header Bar */}
      <div className="pb-3 border-b border-white/[0.06]">
        <h1 className="text-2xl font-black text-white tracking-tight font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-blue-400" />
          <span>Account Settings & Preferences</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Manage your personal details, credentials, classroom audio, and notifications.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Card */}
        <div className="rounded-2xl p-6 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2 border-b border-white/[0.06] pb-3">
            <User className="w-4 h-4 text-blue-400" />
            <span>Profile Details</span>
          </h3>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-blue-500/70 transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Email Address</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090F1D] border border-white/[0.06] text-xs text-slate-500 cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Email is locked to your account</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Role</label>
              <div className="px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs font-bold text-blue-300 uppercase tracking-wider inline-block">
                {user?.role || 'Teacher'}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </form>
        </div>

        {/* Security & Password Card */}
        <div className="rounded-2xl p-6 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2 border-b border-white/[0.06] pb-3">
            <Shield className="w-4 h-4 text-blue-400" />
            <span>Security & Password</span>
          </h3>

          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-blue-500/70 transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-blue-500/70 transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-blue-500/70 transition-all"
                required
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-sm flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{savingPassword ? 'Updating...' : 'Change Password'}</span>
            </button>
          </form>
        </div>

        {/* Preferences & Classroom Audio Card */}
        <div className="md:col-span-2 rounded-2xl p-6 bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] space-y-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2 border-b border-white/[0.06] pb-3">
            <Sliders className="w-4 h-4 text-teal-400" />
            <span>Classroom Experience Preferences</span>
          </h3>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B1120] border border-white/[0.07]">
              <div>
                <div className="text-xs font-bold text-white">Countdown Sound Effects (SFX)</div>
                <div className="text-[11px] text-slate-400">Plays audio cues on the teacher laptop during active question timers</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  savePreferences(
                    !soundEnabled,
                    notificationsEnabled,
                    `Sound effects ${!soundEnabled ? 'enabled' : 'muted'}`
                  )
                }
                className={`w-11 h-6 rounded-full transition-colors relative ${soundEnabled ? 'bg-blue-600' : 'bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${soundEnabled ? 'left-6' : 'left-1'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B1120] border border-white/[0.07]">
              <div>
                <div className="text-xs font-bold text-white">Live Student Join Alerts</div>
                <div className="text-[11px] text-slate-400">Displays subtle notification toasts when participants enter the live lobby</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  savePreferences(
                    soundEnabled,
                    !notificationsEnabled,
                    `Live lobby alerts ${!notificationsEnabled ? 'enabled' : 'disabled'}`
                  )
                }
                className={`w-11 h-6 rounded-full transition-colors relative ${notificationsEnabled ? 'bg-blue-600' : 'bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${notificationsEnabled ? 'left-6' : 'left-1'}`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
