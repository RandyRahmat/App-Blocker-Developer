import { AppLimitGroup, AppLimitRule, DailyFocusLog, FocusSchedule } from '../types/blocker';

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetIsoDate(offsetDays: number, baseIso?: string): string {
  const base = baseIso ? parseIsoToLocalDate(baseIso) : new Date();
  base.setDate(base.getDate() + offsetDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoToLocalDate(iso: string): Date {
  const [yStr, mStr, dStr] = iso.split('-');
  const y = Number(yStr) || 2026;
  const m = (Number(mStr) || 1) - 1;
  const d = Number(dStr) || 1;
  return new Date(y, m, d, 12, 0, 0, 0);
}

export function formatDateShortId(iso: string): string {
  const [yStr, mStr, dStr] = iso.split('-');
  const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  const day = Number(dStr) || 1;
  return `${day} ${MONTH_SHORT_ID[mIdx]} ${yStr}`;
}

export function formatDayMonthShortId(iso: string): string {
  const [, mStr, dStr] = iso.split('-');
  const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  const day = Number(dStr) || 1;
  return `${day} ${MONTH_SHORT_ID[mIdx]}`;
}

export function formatMonthYearId(year: number, monthIndex0: number): string {
  const safeIdx = Math.max(0, Math.min(11, monthIndex0));
  return `${MONTH_NAMES_ID[safeIdx]} ${year}`;
}

export function getMonthShortLabelId(monthIndex0: number): string {
  const safeIdx = Math.max(0, Math.min(11, monthIndex0));
  return MONTH_SHORT_ID[safeIdx];
}

export function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe < 60) {
    return `${safe} mnt`;
  }
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins === 0 ? `${hours} jam` : `${hours}j ${mins}m`;
}

export function formatDurationSecondsCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) {
    return `${safe} dtk`;
  }
  const totalMinutes = Math.floor(safe / 60);
  if (totalMinutes < 60) {
    const secs = safe % 60;
    return secs > 0 && totalMinutes < 10 ? `${totalMinutes}m ${secs}d` : `${totalMinutes} mnt`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `${hours} jam` : `${hours}j ${mins}m`;
}

export function formatCountdownMs(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatMinuteOfDay(minuteOfDay: number): string {
  const normalized = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function createEmptyDailyLog(date: string, budgetMinutesSnapshot = 0): DailyFocusLog {
  return {
    date,
    usageSecondsByPkg: {},
    opensByPkg: {},
    cooldownUntilByPkg: {},
    extensionMinutesByPkg: {},
    shortBlockedByPlatform: {},
    shortSecondsByPlatform: {},
    websiteBlockedByPattern: {},
    interventionsCount: 0,
    focusSessionsCompleted: 0,
    focusSessionMinutes: 0,
    budgetMinutesSnapshot,
  };
}

export function sumRecordValues(record: Record<string, number> | undefined): number {
  if (!record) return 0;
  let total = 0;
  for (const val of Object.values(record)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      total += val;
    }
  }
  return total;
}

export function computeTrackedUsageSeconds(
  log: DailyFocusLog | undefined,
  appRules: AppLimitRule[],
  groups: AppLimitGroup[] = [],
): number {
  if (!log) return 0;
  const activePkgs = new Set<string>();
  for (const r of appRules) {
    if (r.isActive && !r.alwaysBlocked) activePkgs.add(r.packageName);
  }
  for (const g of groups) {
    if (!g.isActive) continue;
    for (const pkg of g.packageNames) {
      activePkgs.add(pkg);
    }
  }
  if (activePkgs.size === 0) {
    return sumRecordValues(log.usageSecondsByPkg);
  }
  let sum = 0;
  for (const pkg of activePkgs) {
    sum += log.usageSecondsByPkg[pkg] ?? 0;
  }
  return sum;
}

export function computeTotalDailyBudgetMinutes(
  appRules: AppLimitRule[],
  groups: AppLimitGroup[] = [],
): number {
  const groupedPackages = new Set<string>();
  let groupTotal = 0;
  for (const g of groups) {
    if (!g.isActive || g.dailyLimitMinutes <= 0) continue;
    groupTotal += g.dailyLimitMinutes;
    for (const pkg of g.packageNames) {
      groupedPackages.add(pkg);
    }
  }

  let ungroupedTotal = 0;
  for (const r of appRules) {
    if (!r.isActive || r.alwaysBlocked || r.dailyLimitMinutes <= 0) continue;
    if (!groupedPackages.has(r.packageName)) {
      ungroupedTotal += r.dailyLimitMinutes;
    }
  }

  return groupTotal + ungroupedTotal;
}

/**
 * Estimates minutes saved from prevented short-feed sessions (~3.5 minutes per prevented doomscroll trigger)
 * plus completed deep-focus minutes.
 */
export function estimateSavedMinutesForLog(log: DailyFocusLog | undefined): number {
  if (!log) return 0;
  const shortsBlocked = sumRecordValues(log.shortBlockedByPlatform);
  const websitesBlocked = sumRecordValues(log.websiteBlockedByPattern);
  const interventions = Math.max(0, log.interventionsCount - shortsBlocked - websitesBlocked);
  return Math.round(
    shortsBlocked * 3.5 +
      websitesBlocked * 4 +
      interventions * 5 +
      log.focusSessionMinutes * 0.4,
  );
}

export type DayDisciplineStatus = 'clean' | 'warning' | 'over' | 'empty';

export function evaluateDayDisciplineStatus(
  log: DailyFocusLog | undefined,
  fallbackBudgetMinutes: number,
): DayDisciplineStatus {
  if (!log) return 'empty';
  const totalUsedSec = sumRecordValues(log.usageSecondsByPkg);
  const totalShorts = sumRecordValues(log.shortBlockedByPlatform);
  const totalWebsites = sumRecordValues(log.websiteBlockedByPattern);
  const totalExtensions = sumRecordValues(log.extensionMinutesByPkg);
  const hasActivity =
    totalUsedSec > 0 ||
    totalShorts > 0 ||
    totalWebsites > 0 ||
    log.focusSessionsCompleted > 0 ||
    log.interventionsCount > 0;

  if (!hasActivity) return 'empty';

  const budgetMinutes =
    log.budgetMinutesSnapshot > 0 ? log.budgetMinutesSnapshot : fallbackBudgetMinutes;
  if (budgetMinutes <= 0) {
    return totalExtensions > 0 ? 'warning' : 'clean';
  }

  const usedMinutes = totalUsedSec / 60;
  if (usedMinutes > budgetMinutes || totalExtensions > 5) {
    return 'over';
  }
  if (usedMinutes >= budgetMinutes * 0.85 || totalExtensions > 0) {
    return 'warning';
  }
  return 'clean';
}

export function calculateFocusStreak(
  dailyLogs: Record<string, DailyFocusLog>,
  todayIso: string,
  fallbackBudgetMinutes: number,
): number {
  let streak = 0;
  for (let offset = 0; offset >= -365; offset -= 1) {
    const iso = getOffsetIsoDate(offset, todayIso);
    const status = evaluateDayDisciplineStatus(dailyLogs[iso], fallbackBudgetMinutes);
    if (status === 'clean' || status === 'warning') {
      streak += 1;
    } else if (offset === 0 && status === 'empty') {
      // Today just started; check yesterday before breaking streak
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function isScheduleActiveNow(
  schedule: Pick<FocusSchedule, 'isActive' | 'daysOfWeek' | 'startMinuteOfDay' | 'endMinuteOfDay'>,
  now: Date = new Date(),
): boolean {
  if (!schedule.isActive) return false;
  const dayIndex = now.getDay();
  const prevDayIndex = (dayIndex + 6) % 7;
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (schedule.startMinuteOfDay <= schedule.endMinuteOfDay) {
    return (
      schedule.daysOfWeek.includes(dayIndex) &&
      nowMin >= schedule.startMinuteOfDay &&
      nowMin < schedule.endMinuteOfDay
    );
  }
  return (
    (schedule.daysOfWeek.includes(dayIndex) && nowMin >= schedule.startMinuteOfDay) ||
    (schedule.daysOfWeek.includes(prevDayIndex) && nowMin < schedule.endMinuteOfDay)
  );
}
