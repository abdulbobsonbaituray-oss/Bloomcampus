import { DailyLogEntry, StudySessionEntry, UserData } from '../types';
import { addDaysISO, formatDateISO, parseDateISO } from './cycleEngine';

export function formatStudyDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) return '0m';
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatTimerClock(elapsedSeconds: number): string {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function getDayStudyMinutes(entry?: DailyLogEntry | null): number {
  if (!entry) return 0;
  const sessions = Array.isArray(entry.studySessions) ? entry.studySessions : [];
  if (sessions.length > 0) {
    return sessions.reduce((sum, s) => sum + (Number(s?.durationMinutes) || 0), 0);
  }
  return Math.max(0, Number(entry.studyMinutes) || 0);
}

export function getDayStudySessions(entry?: DailyLogEntry | null): StudySessionEntry[] {
  if (!entry || !Array.isArray(entry.studySessions)) return [];
  return entry.studySessions.filter(
    (s) => s && typeof s.id === 'string' && (Number(s.durationMinutes) || 0) > 0
  );
}

export function getWeeklyStudyMinutes(userData: UserData, todayISO: string): number {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const dStr = addDaysISO(todayISO, -i);
    total += getDayStudyMinutes(userData.dailyLogs?.[dStr]);
  }
  return total;
}

export function getCurrentStudyStreak(userData: UserData, todayISO: string): number {
  let streak = 0;
  // If today hasn't been logged yet, still preserve active streak ending yesterday
  let cursor = getDayStudyMinutes(userData.dailyLogs?.[todayISO]) > 0
    ? todayISO
    : addDaysISO(todayISO, -1);

  for (let i = 0; i < 365; i++) {
    if (getDayStudyMinutes(userData.dailyLogs?.[cursor]) > 0) {
      streak += 1;
      cursor = addDaysISO(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function getMonthStudyStats(
  userData: UserData,
  year: number,
  month: number,
  todayISO: string
): {
  totalDaysInMonth: number;
  elapsedDaysCount: number;
  studiedDays: number;
  missedDays: number;
  totalMinutes: number;
  consistencyPct: number;
} {
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  let elapsedDaysCount = 0;
  let studiedDays = 0;
  let missedDays = 0;
  let totalMinutes = 0;

  for (let day = 1; day <= totalDaysInMonth; day++) {
    const dStr = formatDateISO(new Date(year, month, day));
    const mins = getDayStudyMinutes(userData.dailyLogs?.[dStr]);
    totalMinutes += mins;

    if (dStr <= todayISO) {
      elapsedDaysCount += 1;
      if (mins > 0) {
        studiedDays += 1;
      } else {
        missedDays += 1;
      }
    } else if (mins > 0) {
      studiedDays += 1;
    }
  }

  const consistencyPct =
    elapsedDaysCount > 0 ? Math.min(100, Math.round((studiedDays / elapsedDaysCount) * 100)) : 0;

  return {
    totalDaysInMonth,
    elapsedDaysCount,
    studiedDays,
    missedDays,
    totalMinutes,
    consistencyPct,
  };
}

export function isFutureDateISO(dateStr: string, todayISO: string): boolean {
  return parseDateISO(dateStr).getTime() > parseDateISO(todayISO).getTime();
}
