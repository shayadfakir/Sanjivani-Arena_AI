import React, { useState } from 'react';
import { Calendar, Clock, Globe, X } from 'lucide-react';

interface ScheduleModalProps {
  isOpen: boolean;
  quizTitle: string;
  initialDateTime?: string | null;
  onSchedule: (scheduledAt: string, timezone: string) => Promise<void>;
  onClose: () => void;
}

export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  isOpen,
  quizTitle,
  initialDateTime,
  onSchedule,
  onClose,
}) => {
  // Default to tomorrow 10:00 AM local time
  const getDefaultDateTime = () => {
    if (initialDateTime) {
      const d = new Date(initialDateTime);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const [dateTime, setDateTime] = useState(getDefaultDateTime);
  const [timezone] = useState('Asia/Kolkata');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const chosenDate = new Date(dateTime);
    if (isNaN(chosenDate.getTime())) {
      setError('Please choose a valid date and time.');
      return;
    }

    if (chosenDate.getTime() <= Date.now()) {
      setError('Scheduled time must be in the future.');
      return;
    }

    try {
      setSubmitting(true);
      await onSchedule(chosenDate.toISOString(), timezone);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to schedule quiz');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Schedule Live Quiz</h3>
              <p className="text-xs text-slate-400 truncate max-w-xs">{quizTitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 text-xs bg-red-950/60 border border-red-500/40 text-red-200 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Date & Start Time
            </label>
            <input
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" />
              Timezone
            </label>
            <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl px-4 py-2 text-xs text-slate-300 flex items-center justify-between">
              <span>{timezone} (Indian Standard Time)</span>
              <span className="text-slate-500 text-[10px]">UTC+05:30</span>
            </div>
          </div>

          <div className="p-3 bg-slate-800/40 rounded-xl border border-slate-700/40 text-xs text-slate-400">
            Backend-driven scheduler: The room lobby will automatically be primed to open at the scheduled start time.
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold rounded-xl text-white bg-purple-600 hover:bg-purple-500 shadow-lg shadow-purple-600/30 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Scheduling...' : 'Save Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
