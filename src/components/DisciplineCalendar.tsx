import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ActiveTheme, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { DailyFocusLog } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import {
  countTotalBlocksForLog,
  DayDisciplineStatus,
  evaluateDayDisciplineStatus,
  formatDateShortId,
  formatDayMonthShortId,
  getMonthShortLabelId,
  getOffsetIsoDate,
  parseIsoToLocalDate,
} from '../utils/timeFormat';

interface DisciplineCalendarProps {
  dailyLogs: Record<string, DailyFocusLog>;
  todayIso: string;
  fallbackBudgetMinutes: number;
  streakDays?: number;
  selectedIso?: string | null;
  onSelectDate?: (iso: string) => void;
}

const WEEKS_PER_VIEW = 18;
const CELL_GAP = 3;
const Y_AXIS_WIDTH = 24;
const ROW_DAY_LABELS = ['', 'Sen', '', 'Rab', '', 'Jum', ''];

type GraphLevel = 0 | 1 | 2 | 3 | 4 | 'over';

interface GraphDayCell {
  iso: string;
  isFuture: boolean;
  status: DayDisciplineStatus;
  level: GraphLevel;
  blockedCount: number;
}

function hexToRgbChannels(hex: string): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed) || full.length !== 6) {
    return '20, 184, 166';
  }
  const r = (parsed >> 16) & 255;
  const g = (parsed >> 8) & 255;
  const b = parsed & 255;
  return `${r}, ${g}, ${b}`;
}

function getShieldRgb(theme: ActiveTheme): string {
  return theme === 'light' ? '220, 38, 38' : '248, 113, 113';
}

function computeGraphLevel(
  log: DailyFocusLog | undefined,
  status: DayDisciplineStatus,
  blockedCount: number,
  isFuture: boolean,
): GraphLevel {
  if (isFuture || status === 'empty' || !log) return 0;
  if (status === 'over') return 'over';

  const score =
    log.focusSessionMinutes +
    blockedCount * 4 +
    (status === 'clean' ? 6 : 2);

  if (score >= 45) return 4;
  if (score >= 24) return 3;
  if (score >= 10) return 2;
  return 1;
}

function getCellBackground(
  level: GraphLevel,
  isFuture: boolean,
  colors: ThemeColors,
  activeTheme: ActiveTheme,
): string {
  if (isFuture) {
    return colors.background;
  }
  if (level === 0) {
    return colors.surfaceElevated;
  }
  if (level === 'over') {
    const shieldRgb = getShieldRgb(activeTheme);
    return `rgba(${shieldRgb}, ${activeTheme === 'light' ? 0.68 : 0.62})`;
  }
  const accentRgb = hexToRgbChannels(colors.primary);
  const alphaMap: Record<1 | 2 | 3 | 4, number> =
    activeTheme === 'light'
      ? { 1: 0.22, 2: 0.45, 3: 0.72, 4: 1 }
      : { 1: 0.24, 2: 0.46, 3: 0.72, 4: 0.96 };
  return `rgba(${accentRgb}, ${alphaMap[level]})`;
}

export function DisciplineCalendar({
  dailyLogs,
  todayIso,
  fallbackBudgetMinutes,
  streakDays = 0,
  selectedIso = null,
  onSelectDate,
}: DisciplineCalendarProps) {
  const { colors, activeTheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [weekOffset, setWeekOffset] = useState(0);
  const [gridAreaWidth, setGridAreaWidth] = useState(296);

  const cellSize = useMemo(() => {
    const raw = Math.floor((gridAreaWidth - (WEEKS_PER_VIEW - 1) * CELL_GAP) / WEEKS_PER_VIEW);
    return Math.max(9, Math.min(18, raw));
  }, [gridAreaWidth]);

  const cellRadius = Math.max(2.5, Math.round(cellSize * 0.24));

  const {
    weeks,
    monthLabels,
    rangeStartIso,
    rangeEndIso,
    activeDaysCount,
    overDaysCount,
    totalBlockedRange,
  } = useMemo(() => {
    const todayDate = parseIsoToLocalDate(todayIso);
    const todayDow = todayDate.getDay(); // 0 = Sun .. 6 = Sat
    const currentWeekSundayIso = getOffsetIsoDate(-todayDow, todayIso);
    const lastWeekSundayIso = getOffsetIsoDate(weekOffset * 7, currentWeekSundayIso);
    const firstWeekSundayIso = getOffsetIsoDate(-(WEEKS_PER_VIEW - 1) * 7, lastWeekSundayIso);

    const builtWeeks: GraphDayCell[][] = [];
    const builtMonthLabels: { colIndex: number; label: string }[] = [];
    let lastLabeledCol = -10;
    let activeDays = 0;
    let overDays = 0;
    let blockedSum = 0;

    for (let w = 0; w < WEEKS_PER_VIEW; w += 1) {
      const weekStartIso = getOffsetIsoDate(w * 7, firstWeekSundayIso);
      const colCells: GraphDayCell[] = [];

      for (let d = 0; d < 7; d += 1) {
        const iso = getOffsetIsoDate(d, weekStartIso);
        const isFuture = iso > todayIso;
        const log = isFuture ? undefined : dailyLogs[iso];
        const status = isFuture
          ? 'empty'
          : evaluateDayDisciplineStatus(log, fallbackBudgetMinutes);
        const blockedCount = isFuture ? 0 : countTotalBlocksForLog(log);
        const level = computeGraphLevel(log, status, blockedCount, isFuture);

        if (!isFuture && status !== 'empty') {
          if (status === 'over') overDays += 1;
          else activeDays += 1;
          blockedSum += blockedCount;
        }

        const dayNum = Number(iso.slice(8, 10));
        if (
          (dayNum === 1 || (w === 0 && d === 0)) &&
          w - lastLabeledCol >= 3 &&
          w <= WEEKS_PER_VIEW - 2
        ) {
          const monthIdx = (Number(iso.slice(5, 7)) || 1) - 1;
          builtMonthLabels.push({
            colIndex: w,
            label: getMonthShortLabelId(monthIdx),
          });
          lastLabeledCol = w;
        }

        colCells.push({
          iso,
          isFuture,
          status,
          level,
          blockedCount,
        });
      }

      builtWeeks.push(colCells);
    }

    const endCandidateIso = getOffsetIsoDate(6, lastWeekSundayIso);
    return {
      weeks: builtWeeks,
      monthLabels: builtMonthLabels,
      rangeStartIso: firstWeekSundayIso,
      rangeEndIso: endCandidateIso > todayIso ? todayIso : endCandidateIso,
      activeDaysCount: activeDays,
      overDaysCount: overDays,
      totalBlockedRange: blockedSum,
    };
  }, [dailyLogs, todayIso, fallbackBudgetMinutes, weekOffset]);

  const shiftWindow = (deltaWeeks: number) => {
    triggerSubtleFeedback(8);
    setWeekOffset((prev) => Math.min(0, prev + deltaWeeks));
  };

  const legendLevels: (0 | 1 | 2 | 3 | 4)[] = [0, 1, 2, 3, 4];

  return (
    <View style={styles.wrapper}>
      <View style={styles.graphCard}>
        {/* Title & Streak Badge */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Kalender Disiplin</Text>
          <View style={styles.streakBadge}>
            <Ionicons name="flame-outline" size={13} color={colors.primary} />
            <Text style={styles.streakBadgeText}>{streakDays}h Streak</Text>
          </View>
        </View>

        {/* Header + Range Navigator */}
        <View style={styles.headerRow}>
          <Pressable
            style={styles.navBtn}
            onPress={() => shiftWindow(-12)}
            hitSlop={8}
            accessibilityLabel="Lihat 12 minggu sebelumnya"
          >
            <Ionicons name="chevron-back" size={17} color={colors.text} />
          </Pressable>

          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>
              {formatDayMonthShortId(rangeStartIso)} – {formatDateShortId(rangeEndIso)}
            </Text>
            <Text style={styles.headerSubtitle}>
              {activeDaysCount} hari disiplin • {totalBlockedRange}× ditahan
              {overDaysCount > 0 ? ` • ${overDaysCount} lewat` : ''}
            </Text>
          </View>

          <View style={styles.headerRightActions}>
            {weekOffset < 0 ? (
              <Pressable
                style={styles.todayChip}
                onPress={() => {
                  triggerSubtleFeedback(8);
                  setWeekOffset(0);
                }}
              >
                <Text style={styles.todayChipText}>Kini</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={[styles.navBtn, weekOffset >= 0 && styles.navBtnDisabled]}
              onPress={() => shiftWindow(12)}
              disabled={weekOffset >= 0}
              hitSlop={8}
              accessibilityLabel="Lihat 12 minggu berikutnya"
            >
              <Ionicons
                name="chevron-forward"
                size={17}
                color={weekOffset >= 0 ? colors.textMuted : colors.text}
              />
            </Pressable>
          </View>
        </View>

        {/* GitHub-Style Contribution Heatmap */}
        <View style={styles.heatmapOuter}>
          {/* Month Headers aligned over corresponding week columns */}
          <View style={styles.monthLabelsRow}>
            <View style={{ width: Y_AXIS_WIDTH }} />
            <View style={styles.monthLabelsTrack}>
              {monthLabels.map((m) => (
                <Text
                  key={`${m.colIndex}-${m.label}`}
                  style={[
                    styles.monthLabelText,
                    { left: m.colIndex * (cellSize + CELL_GAP) },
                  ]}
                >
                  {m.label}
                </Text>
              ))}
            </View>
          </View>

          <View style={styles.matrixRow}>
            {/* Y-Axis Day Labels */}
            <View style={[styles.yAxisCol, { gap: CELL_GAP }]}>
              {ROW_DAY_LABELS.map((lbl, rowIdx) => (
                <View key={`row-lbl-${rowIdx}`} style={[styles.yAxisSlot, { height: cellSize }]}>
                  {lbl ? <Text style={styles.yAxisText}>{lbl}</Text> : null}
                </View>
              ))}
            </View>

            {/* Weeks x 7 Days Square Matrix */}
            <View
              style={[styles.weeksGrid, { gap: CELL_GAP }]}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 0 && Math.abs(w - gridAreaWidth) > 1) {
                  setGridAreaWidth(w);
                }
              }}
            >
              {weeks.map((weekCol, wIdx) => (
                <View key={`w-${wIdx}`} style={[styles.weekColumn, { gap: CELL_GAP }]}>
                  {weekCol.map((cell) => {
                    const isSelected = selectedIso === cell.iso;
                    const isToday = cell.iso === todayIso;
                    const bgColor = getCellBackground(
                      cell.level,
                      cell.isFuture,
                      colors,
                      activeTheme,
                    );
                    const borderColor = isSelected
                      ? colors.text
                      : isToday
                        ? colors.textMuted
                        : cell.isFuture
                          ? 'transparent'
                          : cell.level === 0
                            ? colors.border
                            : 'transparent';

                    return (
                      <Pressable
                        key={cell.iso}
                        disabled={cell.isFuture || !onSelectDate}
                        onPress={() => {
                          if (!onSelectDate || cell.isFuture) return;
                          triggerSubtleFeedback(8);
                          onSelectDate(cell.iso);
                        }}
                        hitSlop={2}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`${formatDateShortId(cell.iso)}, ${
                          cell.status === 'over'
                            ? 'lewat kuota'
                            : cell.status === 'empty'
                              ? 'belum ada aktivitas'
                              : `${cell.blockedCount}× ditahan`
                        }`}
                        style={{
                          width: cellSize,
                          height: cellSize,
                          borderRadius: cellRadius,
                          backgroundColor: bgColor,
                          borderWidth: isSelected ? 1.5 : 1,
                          borderColor,
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* GitHub Intensity Legend */}
        <View style={styles.legendRow}>
          <View style={styles.legendScale}>
            <Text style={styles.legendText}>Sepi</Text>
            {legendLevels.map((lvl) => (
              <View
                key={`leg-${lvl}`}
                style={[
                  styles.legendSquare,
                  {
                    backgroundColor: getCellBackground(lvl, false, colors, activeTheme),
                    borderColor: lvl === 0 ? colors.border : 'transparent',
                    borderWidth: lvl === 0 ? 1 : 0,
                  },
                ]}
              />
            ))}
            <Text style={styles.legendText}>Fokus</Text>
          </View>

          <View style={styles.legendOverGroup}>
            <View
              style={[
                styles.legendSquare,
                {
                  backgroundColor: getCellBackground('over', false, colors, activeTheme),
                },
              ]}
            />
            <Text style={styles.legendText}>Lewat Kuota</Text>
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
    graphCard: {
      backgroundColor: colors.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      gap: 12,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    sectionTitle: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.text,
    },
    streakBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
    },
    streakBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    navBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navBtnDisabled: {
      opacity: 0.45,
    },
    headerTitleCol: {
      flex: 1,
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    headerSubtitle: {
      fontSize: 11.5,
      color: colors.textMuted,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    headerRightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    todayChip: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: colors.primaryLight,
    },
    todayChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
    heatmapOuter: {
      gap: 5,
    },
    monthLabelsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 15,
    },
    monthLabelsTrack: {
      flex: 1,
      height: 15,
      position: 'relative',
    },
    monthLabelText: {
      position: 'absolute',
      top: 0,
      fontSize: 10,
      fontWeight: '600',
      color: colors.textMuted,
    },
    matrixRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    yAxisCol: {
      width: Y_AXIS_WIDTH,
      justifyContent: 'flex-start',
    },
    yAxisSlot: {
      justifyContent: 'center',
    },
    yAxisText: {
      fontSize: 9.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    weeksGrid: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    weekColumn: {
      flexDirection: 'column',
    },
    legendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 9,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    legendScale: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    legendOverGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendSquare: {
      width: 11,
      height: 11,
      borderRadius: 3,
    },
    legendText: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontWeight: '600',
    },
  });
