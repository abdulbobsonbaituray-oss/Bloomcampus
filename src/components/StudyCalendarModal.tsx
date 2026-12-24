import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { StudySessionEntry, UserData } from '../types';
import {
  formatDateISO,
  formatHumanDate,
  getLockedTodayISO,
} from '../utils/cycleEngine';
import {
  formatStudyDuration,
  getDayStudyMinutes,
  getDayStudySessions,
  getMonthStudyStats,
  isFutureDateISO,
} from '../utils/studyTime';

interface StudyCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  userData: UserData;
  initialDateStr: string;
  onAddSession: (dateStr: string, session: StudySessionEntry) => void;
  onDeleteSession: (dateStr: string, sessionId: string) => void;
  onToggleReminder?: (reminderId: string) => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const StudyCalendarModal: React.FC<StudyCalendarModalProps> = ({
  isOpen,
  onClose,
  userData,
  initialDateStr,
  onAddSession,
  onDeleteSession,
  onToggleReminder,
}) => {
  const todayISO = getLockedTodayISO();
  const initialDate = useMemo(() => {
    const parts = (initialDateStr || todayISO).split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date();
  }, [initialDateStr, todayISO]);

  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [activeDateStr, setActiveDateStr] = useState<string>(initialDateStr || todayISO);

  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [quickMinutes, setQuickMinutes] = useState<string>('45');
  const [quickStartTime, setQuickStartTime] = useState<string>('18:00');
  const [quickSubject, setQuickSubject] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setActiveDateStr(initialDateStr || todayISO);
      setViewMonth(initialDate.getMonth());
      setViewYear(initialDate.getFullYear());
      setShowAddForm(false);
    }
  }, [isOpen, initialDateStr, todayISO, initialDate]);

  const monthStats = useMemo(
    () => getMonthStudyStats(userData, viewYear, viewMonth, todayISO),
    [userData, viewYear, viewMonth, todayISO]
  );

  const firstDayIdx = new Date(viewYear, viewMonth, 1).getDay();
  const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

  const remindersByDate = useMemo(() => {
    const map = new Map<string, NonNullable<UserData['academicTasks']>>();
    for (const task of userData.academicTasks || []) {
      if (task?.type === 'Reminder' && task.dueDate) {
        const list = map.get(task.dueDate) || [];
        list.push(task);
        map.set(task.dueDate, list);
      }
    }
    return map;
  }, [userData.academicTasks]);

  const activeEntry = userData.dailyLogs?.[activeDateStr];
  const activeMinutes = getDayStudyMinutes(activeEntry);
  const activeSessions = getDayStudySessions(activeEntry);
  const activeRemindersForDay = useMemo(
    () =>
      (remindersByDate.get(activeDateStr) || []).slice().sort((a, b) =>
        (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99')
      ),
    [remindersByDate, activeDateStr]
  );
  const activeIsFuture = isFutureDateISO(activeDateStr, todayISO);

  if (!isOpen) return null;

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewMonth(next.getMonth());
    setViewYear(next.getFullYear());
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewMonth(now.getMonth());
    setViewYear(now.getFullYear());
    setActiveDateStr(todayISO);
  };

  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(720, Math.round(Number(quickMinutes) || 0)));
    if (!mins) return;

    const [hStr, mStr] = (quickStartTime || '18:00').split(':');
    const startDate = new Date();
    startDate.setHours(Number(hStr) || 18, Number(mStr) || 0, 0, 0);
    const endDate = new Date(startDate.getTime() + mins * 60000);
    const endHHMM = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;

    onAddSession(activeDateStr, {
      id: `study-${Date.now()}`,
      startTime: quickStartTime || '18:00',
      endTime: endHHMM,
      durationMinutes: mins,
      subject: quickSubject.trim() || undefined,
    });
    setQuickSubject('');
    setShowAddForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-calendar-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-cream rounded-3xl border border-lavender-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-lavender-800 via-lavender-700 to-plum-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gold-400">
                Study Attendance Calendar
              </p>
              <h3 id="study-calendar-title" className="font-display font-extrabold text-lg sm:text-xl truncate">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close study calendar"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Month Controls & Summary Stats */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 bg-white rounded-2xl border border-slate-200 p-1 self-start">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="w-8 h-8 rounded-xl hover:bg-lavender-50 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs sm:text-sm font-extrabold text-slate-900 min-w-[130px] text-center">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="w-8 h-8 rounded-xl hover:bg-lavender-50 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={jumpToToday}
                className="px-2.5 h-8 rounded-xl bg-lavender-50 hover:bg-lavender-100 text-lavender-800 text-xs font-bold cursor-pointer"
              >
                Today
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-sage-800">
                <span className="w-3 h-3 rounded-sm bg-sage-600 inline-block" />
                Studied
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-800">
                <span className="w-3 h-3 rounded-sm bg-rose-100 border border-dashed border-rose-400 inline-block" />
                Didn&apos;t Study
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <span className="w-3 h-3 rounded-sm bg-white border border-slate-200 inline-block" />
                Upcoming
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                Reminder
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-sage-50 border border-sage-200 p-3">
              <div className="text-[11px] font-bold text-sage-700">Days Studied</div>
              <div className="text-xl font-display font-extrabold text-sage-950 tabular-nums mt-0.5">
                {monthStats.studiedDays}
              </div>
            </div>
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3">
              <div className="text-[11px] font-bold text-rose-700">Didn&apos;t Study</div>
              <div className="text-xl font-display font-extrabold text-rose-950 tabular-nums mt-0.5">
                {monthStats.missedDays}
              </div>
            </div>
            <div className="rounded-2xl bg-lavender-50 border border-lavender-200 p-3">
              <div className="text-[11px] font-bold text-lavender-700">Total Study Time</div>
              <div className="text-xl font-display font-extrabold text-lavender-950 tabular-nums mt-0.5">
                {formatStudyDuration(monthStats.totalMinutes)}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-3">
              <div className="text-[11px] font-bold text-slate-600">Consistency</div>
              <div className="text-xl font-display font-extrabold text-slate-900 tabular-nums mt-0.5">
                {monthStats.consistencyPct}%
              </div>
            </div>
          </div>

          {/* Calendar Grid + Day Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-3 sm:p-4 shadow-xs">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                {DAY_HEADERS.map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstDayIdx }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-14 sm:h-16 rounded-xl bg-slate-50/40" />
                ))}
                {Array.from({ length: totalDays }).map((_, idx) => {
                  const day = idx + 1;
                  const dStr = formatDateISO(new Date(viewYear, viewMonth, day));
                  const mins = getDayStudyMinutes(userData.dailyLogs?.[dStr]);
                  const isStudied = mins > 0;
                  const isToday = dStr === todayISO;
                  const isSelected = dStr === activeDateStr;
                  const isPastOrToday = dStr <= todayISO;
                  const dayReminders = remindersByDate.get(dStr) || [];
                  const hasPendingReminder = dayReminders.some((r) => !r.completed);
                  const hasAnyReminder = dayReminders.length > 0;

                  let tileClass =
                    'bg-white border border-slate-200/80 text-slate-500 hover:bg-lavender-50/40';
                  if (isStudied) {
                    tileClass =
                      'bg-sage-600 text-white border border-sage-700 hover:bg-sage-700 shadow-2xs';
                  } else if (isPastOrToday) {
                    tileClass =
                      'bg-rose-50/85 text-rose-900 border border-dashed border-rose-300 hover:bg-rose-100/80';
                  }

                  return (
                    <button
                      key={dStr}
                      type="button"
                      onClick={() => {
                        setActiveDateStr(dStr);
                        setShowAddForm(false);
                      }}
                      className={`h-14 sm:h-16 rounded-xl p-1.5 flex flex-col justify-between items-stretch text-left transition-all cursor-pointer tabular-nums ${tileClass} ${
                        isSelected
                          ? 'ring-2 ring-slate-900 ring-offset-1 z-10'
                          : isToday
                          ? 'ring-2 ring-lavender-500/80'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold leading-none">{day}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {hasAnyReminder && (
                            <span
                              title={`${dayReminders.length} reminder(s)`}
                              className={`w-2 h-2 rounded-full ${
                                hasPendingReminder
                                  ? isStudied
                                    ? 'bg-gold-300 ring-1 ring-white/70'
                                    : 'bg-amber-500'
                                  : isStudied
                                  ? 'bg-white/50'
                                  : 'bg-slate-300'
                              }`}
                            />
                          )}
                          {isStudied ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
                          ) : isPastOrToday ? (
                            <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                          ) : null}
                        </div>
                      </div>

                      <div className="text-[10px] font-mono font-bold truncate leading-tight">
                        {isStudied ? formatStudyDuration(mins) : isPastOrToday ? 'Missed' : '—'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Details */}
            <div className="lg:col-span-4 bg-white rounded-3xl border border-lavender-200 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="pb-2.5 border-b border-slate-100">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-lavender-700">
                    Selected Day
                  </div>
                  <div className="font-display font-extrabold text-base text-slate-900 mt-0.5">
                    {formatHumanDate(activeDateStr)}
                  </div>
                  <div className="mt-1.5 text-xs font-bold flex items-center gap-1.5">
                    {activeMinutes > 0 ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-sage-600" />
                        <span className="text-sage-800">
                          Studied · {formatStudyDuration(activeMinutes)}
                        </span>
                      </>
                    ) : activeIsFuture ? (
                      <>
                        <Clock className="w-4 h-4 text-slate-400" />
                        <span className="text-slate-500">Upcoming day</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-500" />
                        <span className="text-rose-700">Didn&apos;t study yet</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Sessions list */}
                <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                  {activeSessions.length === 0 ? (
                    <p className="text-xs text-slate-500 italic bg-cream rounded-xl p-3 border border-slate-200/70">
                      {activeMinutes > 0
                        ? `Total logged: ${formatStudyDuration(activeMinutes)}.`
                        : 'No study sessions recorded on this day.'}
                    </p>
                  ) : (
                    activeSessions.map((session) => (
                      <div
                        key={session.id}
                        className="rounded-xl bg-cream border border-slate-200 px-3 py-2 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {session.subject || 'Study Session'}
                          </div>
                          <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                            {session.startTime} – {session.endTime} ·{' '}
                            <span className="text-sage-700 font-bold">
                              {formatStudyDuration(session.durationMinutes)}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSession(activeDateStr, session.id)}
                          aria-label="Delete study session"
                          className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Reminders for this day */}
                {activeRemindersForDay.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                      <Bell className="w-3 h-3 text-amber-600" />
                      <span>Reminders ({activeRemindersForDay.length})</span>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                      {activeRemindersForDay.map((rem) => (
                        <div
                          key={rem.id}
                          className={`rounded-xl border px-2.5 py-2 flex items-start gap-2 text-xs ${
                            rem.completed
                              ? 'bg-slate-50 border-slate-200 text-slate-500'
                              : 'bg-amber-50/80 border-amber-200 text-amber-950'
                          }`}
                        >
                          {onToggleReminder && (
                            <button
                              type="button"
                              onClick={() => onToggleReminder(rem.id)}
                              aria-label={rem.completed ? 'Mark reminder active' : 'Mark reminder done'}
                              className="mt-0.5 shrink-0 cursor-pointer"
                            >
                              {rem.completed ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-sage-600" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-amber-600" />
                              )}
                            </button>
                          )}
                          <div className="min-w-0">
                            <div className={`font-bold truncate ${rem.completed ? 'line-through' : ''}`}>
                              {rem.title}
                            </div>
                            {rem.dueTime && (
                              <div className="font-mono text-[10px] text-amber-800">
                                {rem.dueTime}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Add session directly inside popup */}
              {!showAddForm ? (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-lavender-700 hover:bg-lavender-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Log Study Time for This Day</span>
                </button>
              ) : (
                <form
                  onSubmit={handleQuickSave}
                  className="rounded-2xl bg-lavender-50 border border-lavender-200 p-3 space-y-2"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-0.5">
                        Start Time
                      </label>
                      <input
                        type="time"
                        value={quickStartTime}
                        onChange={(e) => setQuickStartTime(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-0.5">
                        Minutes
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        value={quickMinutes}
                        onChange={(e) => setQuickMinutes(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 tabular-nums"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={quickSubject}
                    onChange={(e) => setQuickSubject(e.target.value)}
                    placeholder="Subject (optional, e.g. Biology)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 rounded-lg bg-sage-600 hover:bg-sage-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Save Time
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
