import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Moon, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { User, UserSettings } from '../types';
import { Modal } from '../components/ui/Modal';

export function SettingsPage() {
  const { user, settings, theme, updateUserLocal, updateSettingsLocal, setThemeLocal, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Profile form
  const [name, setName] = useState(user?.name || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [major, setMajor] = useState(user?.major || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences form
  const [language, setLanguage] = useState<'en' | 'so'>(settings?.language || 'en');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(settings?.dailyGoalMinutes || 90);
  const [emailNotifications, setEmailNotifications] = useState(settings?.emailNotifications ?? true);
  const [studyReminders, setStudyReminders] = useState(settings?.studyReminders ?? true);
  const [weeklyReport, setWeeklyReport] = useState(settings?.weeklyReport ?? false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  // Delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/settings/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, university, major }),
      });
      updateUserLocal(res.user);
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Could not update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeChange = async (nextTheme: 'dark' | 'light') => {
    setThemeLocal(nextTheme);
    try {
      const res = await apiRequest<{ settings: UserSettings }>('/api/settings/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ theme: nextTheme }),
      });
      updateSettingsLocal(res.settings);
      showToast(`Switched to ${nextTheme} mode.`, 'info');
    } catch (err) {
      showToast((err as Error).message || 'Failed to save theme.', 'error');
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await apiRequest<{ settings: UserSettings }>('/api/settings/preferences', {
        method: 'PATCH',
        body: JSON.stringify({
          theme,
          language,
          dailyGoalMinutes,
          emailNotifications,
          studyReminders,
          weeklyReport,
        }),
      });
      updateSettingsLocal(res.settings);
      showToast('Study preferences saved.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Could not save preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('New password must be at least 8 characters.', 'error');
      return;
    }
    setSavingPass(true);
    try {
      await apiRequest('/api/settings/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Could not update password.', 'error');
    } finally {
      setSavingPass(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await apiRequest('/api/settings/account', { method: 'DELETE' });
      await logout();
      showToast('Your account has been permanently deleted.', 'info');
      navigate('/');
    } catch (err) {
      showToast((err as Error).message || 'Could not delete account.', 'error');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Account & Study Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, security credentials, theme preference, and language defaults.
        </p>
      </div>

      {/* Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-4"
      >
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Student Profile
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              University
            </label>
            <input
              type="text"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="University name"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Major / Field of Study
            </label>
            <input
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="e.g., Computer Engineering"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold disabled:opacity-60"
          >
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Profile</span>
          </button>
        </div>
      </form>

      {/* Theme, Language & Notifications */}
      <form
        onSubmit={handleSavePreferences}
        className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-5"
      >
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Appearance, Language & Notifications
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Interface Theme
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleThemeChange('dark')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                  theme === 'dark'
                    ? 'border-violet-500 bg-violet-600 text-white'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
              <button
                type="button"
                onClick={() => void handleThemeChange('light')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                  theme === 'light'
                    ? 'border-violet-500 bg-violet-600 text-white'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Default AI Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'so')}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            >
              <option value="en">English</option>
              <option value="so">Somali (Af-Soomaali)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Daily Goal (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={480}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
          {[
            {
              label: 'Email study summaries & account alerts',
              checked: emailNotifications,
              onChange: setEmailNotifications,
            },
            {
              label: 'Daily flashcard & quiz study reminders',
              checked: studyReminders,
              onChange: setStudyReminders,
            },
            {
              label: 'Weekly learning analytics digest',
              checked: weeklyReport,
              onChange: setWeeklyReport,
            },
          ].map((item) => (
            <label key={item.label} className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm text-slate-700 dark:text-slate-300">{item.label}</span>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="h-4 w-4 accent-violet-600 rounded"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPrefs}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold disabled:opacity-60"
          >
            {savingPrefs && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Preferences</span>
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-4"
      >
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Change Password
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPass}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/5 text-sm font-semibold"
          >
            {savingPass ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Account Deletion */}
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-rose-600 dark:text-rose-400">
            Delete Account
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Permanently remove your profile, uploaded notes, quizzes, flashcards, and study logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDeleteModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Account</span>
        </button>
      </div>

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Confirm Account Deletion"
        description="This action cannot be undone. All your notes, summaries, quizzes, and flashcards will be permanently deleted."
      >
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => setDeleteModalOpen(false)}
            className="px-4 py-2 rounded-xl text-sm text-slate-500"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deletingAccount}
            onClick={() => void handleDeleteAccount()}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold disabled:opacity-60"
          >
            {deletingAccount ? 'Deleting...' : 'Permanently Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
