import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AcademicTask, UserData } from '../types';
import { formatHumanDate, getLockedTodayISO } from '../utils/cycleEngine';

interface StudyRemindersModalProps {
  isOpen: boolean;
  onClose: () => void;
  userData: UserData;
  defaultDateStr: string;
  onUpdateUser: (updater: (prev: UserData) => UserData) => void;
  showToast: (msg: string, type?: 'success' | 'warning' | 'info') => void;
}

export const StudyRemindersModal: React.FC<StudyRemindersModalProps> = ({
  isOpen,
  onClose,
  userData,
  defaultDateStr,
  onUpdateUser,
  showToast,
}) => {
  const todayISO = getLockedTodayISO();
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [dueDate, setDueDate] = useState(defaultDateStr || todayISO);
  const [dueTime, setDueTime] = useState('');
  const [filter, setFilter] = useState<'upcoming' | 'completed' | 'all'>('upcoming');

  useEffect(() => {
    if (!isOpen) return;
    setDueDate(defaultDateStr || todayISO);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, defaultDateStr, todayISO, onClose]);

  const allReminders = useMemo(() => {
    return (userData.academicTasks || [])
      .filter((t) => t.type === 'Reminder')
      .sort((a, b) => {
        const dateCmp = a.dueDate.localeCompare(b.dueDate);
        if (dateCmp !== 0) return dateCmp;
        return (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99');
      });
  }, [userData.academicTasks]);

  const filteredReminders = useMemo(() => {
    if (filter === 'upcoming') return allReminders.filter((r) => !r.completed);
    if (filter === 'completed') return allReminders.filter((r) => r.completed);
    return allReminders;
  }, [allReminders, filter]);

  const activeCount = useMemo(
    () => allReminders.filter((r) => !r.completed).length,
    [allReminders]
  );
  const completedCount = useMemo(
    () => allReminders.filter((r) => r.completed).length,
    [allReminders]
  );

  if (!isOpen) return null;

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showToast('Please write what you want to be reminded about.', 'warning');
      return;
    }
    const targetDate = dueDate || todayISO;
    const newReminder: AcademicTask = {
      id: `rem-${Date.now()}`,
      title: cleanTitle.slice(0, 200),
      course: 'Reminder',
      dueDate: targetDate,
      dueTime: dueTime.trim() || undefined,
      note: note.trim().slice(0, 500) || undefined,
      type: 'Reminder',
      completed: false,
    };

    onUpdateUser((prev) => ({
      ...prev,
      academicTasks: [...(prev.academicTasks || []), newReminder],
    }));

    setTitle('');
    setNote('');
    setDueTime('');
    setFilter('upcoming');
    showToast(
      `🔔 Reminder saved for ${formatHumanDate(targetDate)}${newReminder.dueTime ? ` at ${newReminder.dueTime}` : ''}.`,
      'success'
    );
  };

  const toggleReminderDone = (id: string) => {
    onUpdateUser((prev) => ({
      ...prev,
      academicTasks: (prev.academicTasks || []).map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t
      ),
    }));
  };

  const deleteReminder = (id: string) => {
    onUpdateUser((prev) => ({
      ...prev,
      academicTasks: (prev.academicTasks || []).filter((t) => t.id !== id),
    }));
    showToast('Reminder deleted.', 'info');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-reminders-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-cream rounded-3xl border border-lavender-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-plum-900 via-lavender-800 to-lavender-700 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-gold-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gold-400">
                Study Sync Notes
              </p>
              <h3
                id="study-reminders-title"
                className="font-display font-extrabold text-lg sm:text-xl truncate"
              >
                Remind Me
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminders popup"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Add Reminder Form */}
          <form
            onSubmit={handleAddReminder}
            className="bg-white rounded-2xl border border-lavender-200 p-4 space-y-3 shadow-xs"
          >
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                What should I remind you about?
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Revise Chapter 4 notes before Friday quiz"
                maxLength={200}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-cream/60 text-xs sm:text-sm font-medium outline-none focus:border-lavender-500 focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Reminder Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-cream/60 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-lavender-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Time (Optional)
                </label>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-cream/60 text-xs sm:text-sm font-bold text-slate-800 outline-none focus:border-lavender-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Extra Note (Optional)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Add details, textbook pages, or things to bring..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-cream/60 text-xs sm:text-sm outline-none focus:border-lavender-500 focus:bg-white resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-lavender-700 hover:bg-lavender-900 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Save Reminder</span>
            </button>
          </form>

          {/* Filter Tabs */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 bg-white rounded-xl border border-slate-200 p-1">
              <button
                type="button"
                onClick={() => setFilter('upcoming')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                  filter === 'upcoming'
                    ? 'bg-lavender-700 text-white'
                    : 'text-slate-600 hover:bg-lavender-50'
                }`}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('completed')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                  filter === 'completed'
                    ? 'bg-sage-600 text-white'
                    : 'text-slate-600 hover:bg-sage-50'
                }`}
              >
                Done ({completedCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors tabular-nums ${
                  filter === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                All ({allReminders.length})
              </button>
            </div>
          </div>

          {/* Reminder List */}
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
            {filteredReminders.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                {filter === 'upcoming'
                  ? 'No active reminders yet. Write something above that you want to remember!'
                  : filter === 'completed'
                  ? 'No completed reminders yet.'
                  : 'No reminders saved yet.'}
              </div>
            ) : (
              filteredReminders.map((rem) => {
                const isOverdue = !rem.completed && rem.dueDate < todayISO;
                const isToday = !rem.completed && rem.dueDate === todayISO;
                return (
                  <div
                    key={rem.id}
                    className={`rounded-2xl p-3.5 border flex items-start justify-between gap-3 transition-all ${
                      rem.completed
                        ? 'bg-slate-50 border-slate-200 opacity-70'
                        : isOverdue
                        ? 'bg-rose-50/70 border-rose-300'
                        : isToday
                        ? 'bg-amber-50/80 border-amber-300'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleReminderDone(rem.id)}
                        aria-label={rem.completed ? 'Mark as not done' : 'Mark as done'}
                        className="mt-0.5 text-lavender-700 hover:text-lavender-900 shrink-0 cursor-pointer"
                      >
                        {rem.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-sage-600" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div
                          className={`text-sm font-bold text-slate-900 break-words ${
                            rem.completed ? 'line-through text-slate-500' : ''
                          }`}
                        >
                          {rem.title}
                        </div>

                        {rem.note && (
                          <p className="text-xs text-slate-600 leading-relaxed break-words">
                            {rem.note}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span className="inline-flex items-center gap-1 text-slate-600 font-mono tabular-nums">
                            <CalendarIcon className="w-3 h-3" />
                            {formatHumanDate(rem.dueDate)}
                          </span>
                          {rem.dueTime && (
                            <span className="inline-flex items-center gap-1 text-slate-600 font-mono tabular-nums">
                              <Clock className="w-3 h-3" />
                              {rem.dueTime}
                            </span>
                          )}
                          {isOverdue && (
                            <span className="text-rose-700 uppercase tracking-wide text-[10px]">
                              Overdue
                            </span>
                          )}
                          {isToday && (
                            <span className="text-amber-800 uppercase tracking-wide text-[10px]">
                              Due Today
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteReminder(rem.id)}
                      aria-label="Delete reminder"
                      className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
