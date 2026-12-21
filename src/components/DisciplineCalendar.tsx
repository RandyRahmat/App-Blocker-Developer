import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DAY_SHORT_LABELS } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { DailyFocusLog } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import {
  DayDisciplineStatus,
  estimateSavedMinutesForLog,
  evaluateDayDisciplineStatus,
  formatDateShortId,
  formatDurationMinutes,
  formatMonthYearId,
  sumRecordValues,
} from '../utils/timeFormat';

interface DisciplineCalendarProps {
  dailyLogs: Record<string, DailyFocusLog>;
  todayIso: string;
  fallbackBudgetMinutes: number;
}

export function DisciplineCalendar({
  dailyLogs,
  todayIso,
  fallbackBudgetMinutes,
}: DisciplineCalendarProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const initialYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const initialMonth = (Number(todayIso.slice(5, 7)) || new Date().getMonth() + 1) - 1;

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [selectedIso, setSelectedIso] = useState(todayIso);

  const shiftMonth = (delta: number) => {
    triggerSubtleFeedback(8);
    const nextDate = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth());
  };

  const { calendarCells, calendarWeeks } = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: {
      key: string;
      day: number | null;
      iso: string | null;
      status: DayDisciplineStatus;
    }[] = [];

    for (let i = 0; i < firstDayOfWeek; i += 1) {
      cells.push({ key: `pad-start-${i}`, day: null, iso: null, status: 'empty' });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      const dStr = String(day).padStart(2, '0');
      const iso = `${viewYear}-${mStr}-${dStr}`;
      const status = evaluateDayDisciplineStatus(dailyLogs[iso], fallbackBudgetMinutes);
      cells.push({ key: iso, day, iso, status });
    }

    let tailIdx = 0;
    while (cells.length % 7 !== 0) {
      cells.push({ key: `pad-end-${tailIdx}`, day: null, iso: null, status: 'empty' });
      tailIdx += 1;
    }

    const weeks: (typeof cells)[] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }

    return { calendarCells: cells, calendarWeeks: weeks };
  }, [viewYear, viewMonth, dailyLogs, fallbackBudgetMinutes]);

  const monthSummary = useMemo(() => {
    let cleanDays = 0;
    let overDays = 0;
    for (const cell of calendarCells) {
      if (!cell.iso) continue;
      if (cell.status === 'clean' || cell.status === 'warning') cleanDays += 1;
      else if (cell.status === 'over') overDays += 1;
    }
    return { cleanDays, overDays };
  }, [calendarCells]);

  const selectedLog = dailyLogs[selectedIso];
  const selectedUsedMin = selectedLog
    ? Math.floor(sumRecordValues(selectedLog.usageSecondsByPkg) / 60)
    : 0;
  const selectedShorts = selectedLog
    ? sumRecordValues(selectedLog.shortBlockedByPlatform)
    : 0;
  const selectedSavedMin = estimateSavedMinutesForLog(selectedLog);

  return (
    <View style={styles.wrapper}>
      <View style={styles.calendarCard}>
        <View style={styles.monthHeader}>
          <Pressable style={styles.navBtn} onPress={() => shiftMonth(-1)} hitSlop={8}>
            <Ionicons name="chevron-back" size={18} color={colors.text} />
          </Pressable>
          <View style={styles.monthTitleCol}>
            <Text style={styles.monthTitle}>{formatMonthYearId(viewYear, viewMonth)}</Text>
            <Text style={styles.monthSubtitle}>
              {monthSummary.cleanDays} hari disiplin • {monthSummary.overDays} lewat kuota
            </Text>
          </View>
          <Pressable style={styles.navBtn} onPress={() => shiftMonth(1)} hitSlop={8}>
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.weekdaysRow}>
          {DAY_SHORT_LABELS.map((lbl) => (
            <View key={lbl} style={styles.weekdayCell}>
              <Text style={styles.weekdayText}>{lbl}</Text>
            </View>
          ))}
        </View>

        <View style={styles.grid}>
          {calendarWeeks.map((week, weekIdx) => (
            <View key={`week-${weekIdx}`} style={styles.weekRow}>
              {week.map((cell) => {
                if (!cell.day || !cell.iso) {
                  return <View key={cell.key} style={styles.dayCellPlaceholder} />;
                }

                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedIso;
                const iso = cell.iso;

                const statusBg =
                  cell.status === 'clean'
                    ? colors.safeBg
                    : cell.status === 'warning'
                      ? colors.warningBg
                      : cell.status === 'over'
                        ? colors.shieldBg
                        : 'transparent';

                const dotColor =
                  cell.status === 'clean'
                    ? colors.safe
                    : cell.status === 'warning'
                      ? colors.warning
                      : cell.status === 'over'
                        ? colors.shield
                        : 'transparent';

                return (
                  <Pressable
                    key={cell.key}
                    style={[
                      styles.dayCell,
                      { backgroundColor: statusBg },
                      isToday && styles.dayCellToday,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setSelectedIso(iso);
                    }}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        isSelected && { color: colors.primary },
                      ]}
                    >
                      {cell.day}
                    </Text>
                    <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.safe }]} />
            <Text style={styles.legendText}>Sesuai Kuota</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
            <Text style={styles.legendText}>Hampir Batas</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.shield }]} />
            <Text style={styles.legendText}>Lewat Kuota</Text>
          </View>
        </View>
      </View>

      <View style={styles.detailCard}>
        <View style={styles.detailHeader}>
          <Ionicons name="calendar-outline" size={17} color={colors.primary} />
          <Text style={styles.detailTitle}>Rincian {formatDateShortId(selectedIso)}</Text>
        </View>

        <View style={styles.detailGrid}>
          <View style={styles.detailStatBox}>
            <Text style={styles.detailStatLabel}>Terpakai</Text>
            <Text style={styles.detailStatValue}>
              {formatDurationMinutes(selectedUsedMin)}
            </Text>
          </View>
          <View style={styles.detailStatBox}>
            <Text style={styles.detailStatLabel}>Short Ditahan</Text>
            <Text style={[styles.detailStatValue, { color: colors.primary }]}>
              {selectedShorts}×
            </Text>
          </View>
          <View style={styles.detailStatBox}>
            <Text style={styles.detailStatLabel}>Waktu Hemat</Text>
            <Text style={[styles.detailStatValue, { color: colors.safe }]}>
              +{formatDurationMinutes(selectedSavedMin)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    wrapper: {
      gap: 12,
    },
    calendarCard: {
      backgroundColor: colors.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
    },
    monthHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    navBtn: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthTitleCol: {
      alignItems: 'center',
    },
    monthTitle: {
      fontSize: 15.5,
      fontWeight: '700',
      color: colors.text,
    },
    monthSubtitle: {
      fontSize: 11.5,
      color: colors.textMuted,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    weekdaysRow: {
      flexDirection: 'row',
      gap: 4,
    },
    weekdayCell: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 2,
    },
    weekdayText: {
      textAlign: 'center',
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
    },
    grid: {
      gap: 5,
    },
    weekRow: {
      flexDirection: 'row',
      gap: 4,
    },
    dayCellPlaceholder: {
      flex: 1,
      height: 44,
    },
    dayCell: {
      flex: 1,
      height: 44,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    dayCellToday: {
      borderColor: colors.border,
    },
    dayCellSelected: {
      borderColor: colors.primary,
    },
    dayNumber: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    statusDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    legendText: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '600',
    },
    detailCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 11,
    },
    detailHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    detailTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    detailGrid: {
      flexDirection: 'row',
      gap: 8,
    },
    detailStatBox: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      alignItems: 'center',
      gap: 3,
    },
    detailStatLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    detailStatValue: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
  });
