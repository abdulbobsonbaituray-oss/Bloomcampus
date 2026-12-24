import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { StudySessionEntry, UserData } from '../types';
import { PHASE_ADVISOR_DATA } from '../constants';
import {
  calculateCycleMetrics,
  formatHumanDate,
  getLockedTodayISO,
} from '../utils/cycleEngine';
import {
  formatHHMM,
  formatStudyDuration,
  formatTimerClock,
  getCurrentStudyStreak,
  getDayStudyMinutes,
  getDayStudySessions,
  getMonthStudyStats,
  getWeeklyStudyMinutes,
} from '../utils/studyTime';
import { StudyCalendarModal } from './StudyCalendarModal';
import { StudyRemindersModal } from './StudyRemindersModal';

interface StudyTrackerWidgetProps {
  userData: UserData;
  selectedDateStr: string;
  onUpdateUser: (updater: (prev: UserData) => UserData) => void;
  showToast: (msg: string, type?: 'success' | 'warning' | 'info') => void;
}

interface PersistedTimerState {
  running: boolean;
  accumulatedSeconds: number;
  startedAtMs: number | null;
  sessionStartIso: string | null;
  subject: string;
}

const TIMER_STORAGE_KEY_PREFIX = 'bloomcampus_study_timer_v1';

function getTimerStorageKey(userData: UserData): string {
  const identity = (userData.uid || userData.email || 'default')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '_');
  return `${TIMER_STORAGE_KEY_PREFIX}_${identity}`;
}

function emptyTimerState(): PersistedTimerState {
  return {
    running: false,
    accumulatedSeconds: 0,
    startedAtMs: null,
    sessionStartIso: null,
    subject: '',
  };
}

function readPersistedTimer(storageKey: string): PersistedTimerState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return emptyTimerState();
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    return {
      running: Boolean(parsed.running),
      accumulatedSeconds: Math.max(0, Number(parsed.accumulatedSeconds) || 0),
      startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : null,
      sessionStartIso: typeof parsed.sessionStartIso === 'string' ? parsed.sessionStartIso : null,
      subject: typeof parsed.subject === 'string' ? parsed.subject : '',
    };
  } catch {
    return emptyTimerState();
  }
}

export const StudyTrackerWidget: React.FC<StudyTrackerWidgetProps> = ({
  userData,
  selectedDateStr,
  onUpdateUser,
  showToast,
}) => {
  const todayISO = getLockedTodayISO();
  const timerStorageKey = useMemo(() => getTimerStorageKey(userData), [userData.uid, userData.email]);
  const [timer, setTimer] = useState<PersistedTimerState>(() => readPersistedTimer(timerStorageKey));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [remindersOpen, setRemindersOpen] = useState<boolean>(false);
  const [showStudyTimer, setShowStudyTimer] = useState<boolean>(false);
  const [showStudyStats, setShowStudyStats] = useState<boolean>(false);

  const [showManualForm, setShowManualForm] = useState<boolean>(false);
  const [manualDate, setManualDate] = useState<string>(selectedDateStr || todayISO);
  const [manualStart, setManualStart] = useState<string>('18:00');
  const [manualMinutes, setManualMinutes] = useState<string>('30');
  const [manualSubject, setManualSubject] = useState<string>('');

  useEffect(() => {
    setManualDate(selectedDateStr || todayISO);
  }, [selectedDateStr, todayISO]);

  useEffect(() => {
    setTimer(readPersistedTimer(timerStorageKey));
    setNowMs(Date.now());
  }, [timerStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(timerStorageKey, JSON.stringify(timer));
    } catch {
      // ignore storage quota errors
    }
  }, [timerStorageKey, timer]);

  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer.running]);

  const elapsedSeconds = useMemo(() => {
    if (!timer.running || !timer.startedAtMs) return timer.accumulatedSeconds;
    return timer.accumulatedSeconds + Math.max(0, Math.floor((nowMs - timer.startedAtMs) / 1000));
  }, [timer, nowMs]);

  const addStudySession = useCallback(
    (dateStr: string, session: StudySessionEntry) => {
      onUpdateUser((prev) => {
        const dayMetrics = calculateCycleMetrics(prev, dateStr);
        const derivedStage =
          dayMetrics.hasLoggedPeriods && dayMetrics.cycleDay > 0
            ? PHASE_ADVISOR_DATA[dayMetrics.stageKey].shortName
            : null;
        const existing = prev.dailyLogs?.[dateStr] || {
          mood: null,
          stageAtLog: derivedStage,
          symptoms: [],
          symptomDurations: {},
          intensity: {},
          habits: [],
          notes: '',
          waterGlasses: 0,
          loggedSnacks: [],
          cravingLogged: null,
        };
        const prevSessions = Array.isArray(existing.studySessions)
          ? existing.studySessions
          : [];
        const nextSessions = [...prevSessions, session];
        const nextMinutes = nextSessions.reduce(
          (sum, s) => sum + (Number(s?.durationMinutes) || 0),
          0
        );
        return {
          ...prev,
          dailyLogs: {
            ...(prev.dailyLogs || {}),
            [dateStr]: {
              ...existing,
              stageAtLog: existing.stageAtLog || derivedStage,
              studySessions: nextSessions,
              studyMinutes: nextMinutes,
            },
          },
        };
      });
      showToast(
        `⏱️ Logged ${formatStudyDuration(session.durationMinutes)} of study time for ${formatHumanDate(dateStr)}.`,
        'success'
      );
    },
    [onUpdateUser, showToast]
  );

  const deleteStudySession = useCallback(
    (dateStr: string, sessionId: string) => {
      onUpdateUser((prev) => {
        const existing = prev.dailyLogs?.[dateStr];
        if (!existing) return prev;
        const nextSessions = (existing.studySessions || []).filter((s) => s.id !== sessionId);
        const nextMinutes = nextSessions.reduce(
          (sum, s) => sum + (Number(s?.durationMinutes) || 0),
          0
        );
        return {
          ...prev,
          dailyLogs: {
            ...(prev.dailyLogs || {}),
            [dateStr]: {
              ...existing,
              studySessions: nextSessions,
              studyMinutes: nextMinutes,
            },
          },
        };
      });
      showToast('Study session removed.', 'info');
    },
    [onUpdateUser, showToast]
  );

  const handleStartOrResume = () => {
    const now = Date.now();
    setNowMs(now);
    setTimer((prev) => ({
      ...prev,
      running: true,
      startedAtMs: now,
      sessionStartIso: prev.sessionStartIso || new Date(now).toISOString(),
    }));
  };

  const handlePause = () => {
    const now = Date.now();
    setTimer((prev) => {
      const added = prev.startedAtMs ? Math.max(0, Math.floor((now - prev.startedAtMs) / 1000)) : 0;
      return {
        ...prev,
        running: false,
        accumulatedSeconds: prev.accumulatedSeconds + added,
        startedAtMs: null,
      };
    });
  };

  const handleReset = () => {
    setTimer((prev) => ({
      running: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
      sessionStartIso: null,
      subject: prev.subject,
    }));
  };

  const handleSaveTimerSession = () => {
    if (elapsedSeconds < 30) {
      showToast('Study for at least 30 seconds before saving, or use Quick Add below.', 'warning');
      return;
    }
    const nowDate = new Date();
    const startDate = timer.sessionStartIso
      ? new Date(timer.sessionStartIso)
      : new Date(nowDate.getTime() - elapsedSeconds * 1000);
    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

    const pad2 = (n: number) => String(n).padStart(2, '0');
    const sessionDateStr = `${startDate.getFullYear()}-${pad2(startDate.getMonth() + 1)}-${pad2(startDate.getDate())}`;

    addStudySession(sessionDateStr || todayISO, {
      id: `study-${Date.now()}`,
      startTime: formatHHMM(startDate),
      endTime: formatHHMM(nowDate),
      durationMinutes,
      subject: timer.subject.trim() || undefined,
    });

    setTimer({
      running: false,
      accumulatedSeconds: 0,
      startedAtMs: null,
      sessionStartIso: null,
      subject: '',
    });
  };

  const handleQuickPreset = (minutes: number) => {
    const end = new Date();
    const start = new Date(end.getTime() - minutes * 60000);
    addStudySession(selectedDateStr || todayISO, {
      id: `study-${Date.now()}`,
      startTime: formatHHMM(start),
      endTime: formatHHMM(end),
      durationMinutes: minutes,
      subject: timer.subject.trim() || undefined,
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(720, Math.round(Number(manualMinutes) || 0)));
    if (!manualDate || !mins) {
      showToast('Enter a valid study date and duration in minutes.', 'warning');
      return;
    }
    const [hStr, mStr] = (manualStart || '18:00').split(':');
    const startObj = new Date();
    startObj.setHours(Number(hStr) || 18, Number(mStr) || 0, 0, 0);
    const endObj = new Date(startObj.getTime() + mins * 60000);

    addStudySession(manualDate, {
      id: `study-${Date.now()}`,
      startTime: manualStart || '18:00',
      endTime: formatHHMM(endObj),
      durationMinutes: mins,
      subject: manualSubject.trim() || undefined,
    });
    setManualSubject('');
    setShowManualForm(false);
  };

  const nowObj = new Date();
  const todayMinutes = getDayStudyMinutes(userData.dailyLogs?.[todayISO]);
  const weeklyMinutes = useMemo(
    () => getWeeklyStudyMinutes(userData, todayISO),
    [userData, todayISO]
  );
  const currentStreak = useMemo(
    () => getCurrentStudyStreak(userData, todayISO),
    [userData, todayISO]
  );
  const monthStats = useMemo(
    () => getMonthStudyStats(userData, nowObj.getFullYear(), nowObj.getMonth(), todayISO),
    [userData, todayISO]
  );
  const selectedDaySessions = getDayStudySessions(userData.dailyLogs?.[selectedDateStr || todayISO]);
  const selectedDayMinutes = getDayStudyMinutes(userData.dailyLogs?.[selectedDateStr || todayISO]);
  const activeReminders = useMemo(
    () => (userData.academicTasks || []).filter((t) => t.type === 'Reminder' && !t.completed),
    [userData.academicTasks]
  );
  const dueOrOverdueRemindersCount = useMemo(
    () => activeReminders.filter((r) => r.dueDate <= todayISO).length,
    [activeReminders, todayISO]
  );

  // Check for due-time reminders and alert once per reminder per account
  useEffect(() => {
    const accountKey = (userData.uid || userData.email || 'default')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '_');
    const storageKey = `bloomcampus_notified_reminders_v1_${accountKey}`;

    const checkDueReminders = () => {
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      let notified: Record<string, string> = {};
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') notified = parsed as Record<string, string>;
        }
      } catch {
        // ignore
      }

      let updated = false;
      for (const rem of activeReminders) {
        if (rem.dueDate !== todayISO) continue;
        if (!rem.dueTime) continue;
        if (rem.dueTime > currentHHMM) continue;
        const token = `${rem.dueDate}@${rem.dueTime}`;
        if (notified[rem.id] === token) continue;

        notified[rem.id] = token;
        updated = true;
        showToast(
          `🔔 Reminder due (${rem.dueTime}): ${rem.title}`,
          'warning'
        );
        break; // Show one alert at a time so toasts don't overwrite each other
      }

      if (updated) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(notified));
        } catch {
          // ignore
        }
      }
    };

    checkDueReminders();
    const intervalId = window.setInterval(checkDueReminders, 30_000);
    return () => window.clearInterval(intervalId);
  }, [activeReminders, todayISO, userData.uid, userData.email, showToast]);

  const handleToggleReminder = useCallback(
    (reminderId: string) => {
      onUpdateUser((prev) => ({
        ...prev,
        academicTasks: (prev.academicTasks || []).map((t) =>
          t.id === reminderId ? { ...t, completed: !t.completed } : t
        ),
      }));
    },
    [onUpdateUser]
  );

  return (
    <section className="bg-white rounded-3xl shadow-sm border border-lavender-200 p-5 sm:p-6 space-y-5">
      {/* Header + Calendar Popup Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-sage-700">
            Focus Time &amp; Attendance
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-sage-600" />
            <span>Study Time Tracker</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Track your study sessions live or log completed hours, then open the calendar to see every day you studied and missed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setRemindersOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs sm:text-sm flex items-center gap-2 shadow-2xs transition-all cursor-pointer tabular-nums"
          >
            <Bell className={`w-4 h-4 ${dueOrOverdueRemindersCount > 0 ? 'text-amber-600' : 'text-amber-700'}`} />
            <span>
              Remind Me{activeReminders.length > 0 ? ` (${activeReminders.length})` : ''}
            </span>
            {dueOrOverdueRemindersCount > 0 && (
              <span
                className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                title={`${dueOrOverdueRemindersCount} reminder(s) due today or overdue`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-lavender-700 hover:bg-lavender-900 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <CalendarIcon className="w-4 h-4" />
            <span>Open Study Calendar</span>
          </button>
        </div>
      </div>

      {/* Minimized-by-default Live Timer & Quick Log */}
      <div className="rounded-2xl border border-lavender-200 bg-lavender-50/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowStudyTimer((prev) => !prev)}
          aria-expanded={showStudyTimer}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-lavender-50 transition-colors cursor-pointer"
        >
          <span className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                timer.running ? 'bg-sage-600 animate-pulse' : 'bg-slate-400'
              }`}
            />
            <span className="truncate">
              {timer.running ? 'Timer Running' : elapsedSeconds > 0 ? 'Timer Paused' : 'Live Study Timer & Quick Log'}
            </span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-bold text-lavender-900 tabular-nums">
              {timer.running || elapsedSeconds > 0
                ? formatTimerClock(elapsedSeconds)
                : formatStudyDuration(todayMinutes) + ' today'}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                showStudyTimer ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {showStudyTimer && (
        <div className="p-4 sm:p-5 space-y-4 border-t border-lavender-200 bg-gradient-to-br from-lavender-50 via-white to-sage-50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-lavender-700">
              <span
                className={`w-2 h-2 rounded-full ${
                  timer.running ? 'bg-sage-600 animate-pulse' : 'bg-slate-400'
                }`}
              />
              <span>{timer.running ? 'Session Running' : elapsedSeconds > 0 ? 'Paused' : 'Ready to Start'}</span>
            </div>
            <div className="font-mono font-bold text-4xl sm:text-5xl text-slate-900 tracking-tight tabular-nums">
              {formatTimerClock(elapsedSeconds)}
            </div>
          </div>

          <div className="w-full md:w-64 space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Subject / Topic (Optional)
            </label>
            <input
              type="text"
              value={timer.subject}
              onChange={(e) => setTimer((prev) => ({ ...prev, subject: e.target.value }))}
              placeholder="e.g., Anatomy Ch. 4"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium outline-none focus:border-lavender-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!timer.running ? (
            <button
              type="button"
              onClick={handleStartOrResume}
              className="px-5 py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{elapsedSeconds > 0 ? 'Resume' : 'Start Studying'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePause}
              className="px-5 py-2.5 rounded-xl bg-peach-600 hover:bg-peach-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-colors"
            >
              <Pause className="w-4 h-4 fill-current" />
              <span>Pause</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSaveTimerSession}
            disabled={elapsedSeconds === 0}
            className="px-4 py-2.5 rounded-xl bg-lavender-700 hover:bg-lavender-900 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save &amp; Finish</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={elapsedSeconds === 0 && !timer.running}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-45 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>
        </div>

        {/* Quick-add presets + Manual Log Toggle */}
        <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Quick log:</span>
            {[15, 30, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleQuickPreset(m)}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-sage-50 border border-slate-200 hover:border-sage-300 text-xs font-bold text-slate-700 hover:text-sage-800 cursor-pointer tabular-nums transition-colors"
              >
                +{m}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="text-xs font-bold text-lavender-700 hover:text-lavender-900 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showManualForm ? 'Hide Manual Entry' : 'Log Custom Date & Time'}</span>
          </button>
        </div>

        {showManualForm && (
          <form
            onSubmit={handleManualSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 bg-white p-3.5 rounded-2xl border border-slate-200"
          >
            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Date</label>
              <input
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Start Time</label>
              <input
                type="time"
                value={manualStart}
                onChange={(e) => setManualStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Minutes</label>
              <input
                type="number"
                min={1}
                max={720}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 tabular-nums"
              />
            </div>
            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Subject</label>
              <input
                type="text"
                value={manualSubject}
                onChange={(e) => setManualSubject(e.target.value)}
                placeholder="Optional topic"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="lg:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-3 rounded-xl bg-sage-600 hover:bg-sage-700 text-white text-xs font-bold cursor-pointer"
              >
                Save Log
              </button>
            </div>
          </form>
        )}
      </div>
        )}
      </div>

      {/* Minimized-by-default Study Stats & Selected Day Sessions */}
      <div className="rounded-2xl bg-cream/70 border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowStudyStats((prev) => !prev)}
          aria-expanded={showStudyStats}
          className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-lavender-50/60 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900">
            <CheckCircle2
              className={`w-4 h-4 ${selectedDayMinutes > 0 ? 'text-sage-600' : 'text-slate-400'}`}
            />
            <span>Study Stats &amp; Sessions</span>
          </span>
          <span className="flex items-center gap-2 text-[11px] font-mono font-bold text-slate-700 tabular-nums shrink-0">
            <span>Today: {formatStudyDuration(todayMinutes)}</span>
            <span className="text-slate-300">·</span>
            <span>Streak: {currentStreak}d</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                showStudyStats ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {showStudyStats && (
          <div className="p-4 border-t border-slate-200 bg-white space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-sage-50 border border-sage-200 p-3">
                <div className="text-[11px] font-bold text-sage-700">Today&apos;s Study Time</div>
                <div className="text-xl font-display font-extrabold text-sage-950 tabular-nums mt-0.5">
                  {formatStudyDuration(todayMinutes)}
                </div>
              </div>
              <div className="rounded-2xl bg-lavender-50 border border-lavender-200 p-3">
                <div className="text-[11px] font-bold text-lavender-700">Last 7 Days</div>
                <div className="text-xl font-display font-extrabold text-lavender-950 tabular-nums mt-0.5">
                  {formatStudyDuration(weeklyMinutes)}
                </div>
              </div>
              <div className="rounded-2xl bg-cream border border-slate-200 p-3">
                <div className="text-[11px] font-bold text-slate-600">Studied This Month</div>
                <div className="text-xl font-display font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {monthStats.studiedDays}
                  <span className="text-xs font-bold text-slate-500"> / {monthStats.elapsedDaysCount}d</span>
                </div>
              </div>
              <div className="rounded-2xl bg-peach-50 border border-peach-200 p-3">
                <div className="text-[11px] font-bold text-peach-800 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-peach-600" />
                  <span>Study Streak</span>
                </div>
                <div className="text-xl font-display font-extrabold text-peach-950 tabular-nums mt-0.5">
                  {currentStreak}
                  <span className="text-xs font-bold text-peach-700"> {currentStreak === 1 ? 'day' : 'days'}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-800">
                <span>Sessions on {formatHumanDate(selectedDateStr || todayISO)}</span>
                <span className="font-mono font-bold text-sage-800 tabular-nums">
                  Total: {formatStudyDuration(selectedDayMinutes)}
                </span>
              </div>

              {selectedDaySessions.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  No sessions logged for this date yet. Open &ldquo;Live Study Timer &amp; Quick Log&rdquo; above to start.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {selectedDaySessions.map((session) => (
                    <div
                      key={session.id}
                      className="rounded-xl bg-cream border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 text-xs"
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
                        onClick={() => deleteStudySession(selectedDateStr || todayISO, session.id)}
                        aria-label="Delete study session"
                        className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Popup Study Attendance Calendar */}
      <StudyCalendarModal
        isOpen={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        userData={userData}
        initialDateStr={selectedDateStr || todayISO}
        onAddSession={addStudySession}
        onDeleteSession={deleteStudySession}
        onToggleReminder={handleToggleReminder}
      />

      {/* Popup Study Reminders */}
      <StudyRemindersModal
        isOpen={remindersOpen}
        onClose={() => setRemindersOpen(false)}
        userData={userData}
        defaultDateStr={selectedDateStr || todayISO}
        onUpdateUser={onUpdateUser}
        showToast={showToast}
      />
    </section>
  );
};
