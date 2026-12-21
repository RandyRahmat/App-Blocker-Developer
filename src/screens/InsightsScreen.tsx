import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadgeIcon } from '../components/AppBadgeIcon';
import { DisciplineCalendar } from '../components/DisciplineCalendar';
import { ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { lookupCatalogAppMeta } from '../services/storage';
import { useTheme } from '../context/ThemeContext';
import {
  AppLimitRule,
  DailyFocusLog,
  InsightsPeriodMode,
  InsightsViewMode,
  InstalledAppInfo,
} from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import {
  estimateSavedMinutesForLog,
  formatDayMonthShortId,
  formatDurationMinutes,
  getOffsetIsoDate,
  sumRecordValues,
} from '../utils/timeFormat';

interface InsightsScreenProps {
  dailyLogs: Record<string, DailyFocusLog>;
  appRules: AppLimitRule[];
  installedApps: InstalledAppInfo[];
  shortFeedPlatforms: ShortFeedPlatformMeta[];
  todayIso: string;
  totalBudgetMinutes: number;
  streakDays: number;
  scrollToTopSignal: number;
}

const PERIOD_OPTIONS: { key: InsightsPeriodMode; label: string }[] = [
  { key: 'today', label: 'Hari Ini' },
  { key: '7d', label: '7 Hari' },
  { key: '30d', label: '30 Hari' },
  { key: 'all', label: 'Semua' },
];

const IGNORED_BREAKDOWN_PACKAGES = new Set([
  'com.waferdev.appblocker',
  'com.android.systemui',
  'com.android.permissioncontroller',
  'com.google.android.permissioncontroller',
]);

export function InsightsScreen({
  dailyLogs,
  appRules,
  installedApps,
  shortFeedPlatforms,
  todayIso,
  totalBudgetMinutes,
  streakDays,
  scrollToTopSignal,
}: InsightsScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [viewMode, setViewMode] = useState<InsightsViewMode>('chart');
  const [period, setPeriod] = useState<InsightsPeriodMode>('7d');

  useEffect(() => {
    if (!scrollToTopSignal) return;
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }, [scrollToTopSignal]);

  const matchingLogs = useMemo(() => {
    const entries = Object.values(dailyLogs);
    if (period === 'today') {
      return dailyLogs[todayIso] ? [dailyLogs[todayIso]] : [];
    }
    if (period === 'all') {
      return entries;
    }
    const daysBack = period === '7d' ? 6 : 29;
    const minIso = getOffsetIsoDate(-daysBack, todayIso);
    return entries.filter((log) => log.date >= minIso && log.date <= todayIso);
  }, [dailyLogs, period, todayIso]);

  const aggregated = useMemo(() => {
    let totalUsageSeconds = 0;
    let totalShortsBlocked = 0;
    let totalWebsitesBlocked = 0;
    let totalSavedMinutes = 0;
    let totalFocusSessions = 0;
    let totalFocusMinutes = 0;
    const perPkgSeconds: Record<string, number> = {};
    const perPkgOpens: Record<string, number> = {};
    const perShortBlocked: Record<string, number> = {};

    for (const log of matchingLogs) {
      totalUsageSeconds += sumRecordValues(log.usageSecondsByPkg);
      totalShortsBlocked += sumRecordValues(log.shortBlockedByPlatform);
      totalWebsitesBlocked += sumRecordValues(log.websiteBlockedByPattern);
      totalSavedMinutes += estimateSavedMinutesForLog(log);
      totalFocusSessions += log.focusSessionsCompleted;
      totalFocusMinutes += log.focusSessionMinutes;

      for (const [pkg, sec] of Object.entries(log.usageSecondsByPkg)) {
        perPkgSeconds[pkg] = (perPkgSeconds[pkg] ?? 0) + (sec || 0);
      }
      for (const [pkg, cnt] of Object.entries(log.opensByPkg)) {
        perPkgOpens[pkg] = (perPkgOpens[pkg] ?? 0) + (cnt || 0);
      }
      for (const [pid, cnt] of Object.entries(log.shortBlockedByPlatform)) {
        perShortBlocked[pid] = (perShortBlocked[pid] ?? 0) + (cnt || 0);
      }
    }

    const ruleMap = new Map(appRules.map((r) => [r.packageName, r]));
    const installedMap = new Map(installedApps.map((a) => [a.packageName, a]));
    const appBreakdown = Object.entries(perPkgSeconds)
      .filter(([pkg, sec]) => sec >= 30 && !IGNORED_BREAKDOWN_PACKAGES.has(pkg))
      .map(([pkg, sec]) => {
        const rule = ruleMap.get(pkg);
        const installed = installedMap.get(pkg);
        const meta = lookupCatalogAppMeta(pkg, installed?.appName || rule?.appName);
        return {
          packageName: pkg,
          appName: installed?.appName || rule?.appName || meta.appName,
          iconName: rule?.iconName || meta.iconName,
          color: rule?.color || meta.color,
          iconUri: installed?.iconUri ?? rule?.iconUri ?? null,
          minutes: Math.max(1, Math.round(sec / 60)),
          opens: perPkgOpens[pkg] ?? 0,
        };
      })
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 8);

    return {
      totalUsedMinutes: Math.floor(totalUsageSeconds / 60),
      totalShortsBlocked,
      totalWebsitesBlocked,
      totalSavedMinutes,
      totalFocusSessions,
      totalFocusMinutes,
      appBreakdown,
      perShortBlocked,
    };
  }, [matchingLogs, appRules, installedApps]);

  const last7DaysBars = useMemo(() => {
    const items: {
      iso: string;
      label: string;
      usedMinutes: number;
      budgetMinutes: number;
    }[] = [];

    for (let offset = -6; offset <= 0; offset += 1) {
      const iso = getOffsetIsoDate(offset, todayIso);
      const log = dailyLogs[iso];
      const usedMinutes = log
        ? Math.floor(sumRecordValues(log.usageSecondsByPkg) / 60)
        : 0;
      const budget =
        log && log.budgetMinutesSnapshot > 0
          ? log.budgetMinutesSnapshot
          : totalBudgetMinutes;
      items.push({
        iso,
        label: offset === 0 ? 'Hari Ini' : formatDayMonthShortId(iso),
        usedMinutes,
        budgetMinutes: budget,
      });
    }
    return items;
  }, [dailyLogs, todayIso, totalBudgetMinutes]);

  const maxBarMinutes = useMemo(() => {
    let peak = Math.max(30, totalBudgetMinutes);
    for (const item of last7DaysBars) {
      if (item.usedMinutes > peak) peak = item.usedMinutes;
    }
    return peak;
  }, [last7DaysBars, totalBudgetMinutes]);

  return (
    <ScrollView
      ref={scrollViewRef}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* View Mode Switcher: Grafik vs Kalender */}
      <View style={styles.modeSwitchRow}>
        <Pressable
          style={[styles.modeBtn, viewMode === 'chart' && styles.modeBtnActive]}
          onPress={() => {
            triggerSubtleFeedback(8);
            setViewMode('chart');
          }}
        >
          <Ionicons
            name="bar-chart-outline"
            size={15}
            color={viewMode === 'chart' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.modeBtnText,
              viewMode === 'chart' && styles.modeBtnTextActive,
            ]}
          >
            Grafik Fokus
          </Text>
        </Pressable>

        <Pressable
          style={[styles.modeBtn, viewMode === 'calendar' && styles.modeBtnActive]}
          onPress={() => {
            triggerSubtleFeedback(8);
            setViewMode('calendar');
          }}
        >
          <Ionicons
            name="calendar-outline"
            size={15}
            color={viewMode === 'calendar' ? colors.primary : colors.textMuted}
          />
          <Text
            style={[
              styles.modeBtnText,
              viewMode === 'calendar' && styles.modeBtnTextActive,
            ]}
          >
            Kalender ({streakDays}h Streak)
          </Text>
        </Pressable>
      </View>

      {viewMode === 'calendar' ? (
        <DisciplineCalendar
          dailyLogs={dailyLogs}
          todayIso={todayIso}
          fallbackBudgetMinutes={totalBudgetMinutes}
        />
      ) : (
        <>
          <View style={styles.periodChipsRow}>
            {PERIOD_OPTIONS.map((opt) => {
              const selected = period === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  style={[styles.periodChip, selected && styles.periodChipSelected]}
                  onPress={() => {
                    triggerSubtleFeedback(8);
                    setPeriod(opt.key);
                  }}
                >
                  <Text
                    style={[
                      styles.periodChipText,
                      selected && styles.periodChipTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 3-Metric Bento Strip */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>Waktu Hemat</Text>
              <Text style={[styles.summaryValue, { color: colors.safe }]}>
                +{formatDurationMinutes(aggregated.totalSavedMinutes)}
              </Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>Distraksi Ditahan</Text>
              <Text style={[styles.summaryValue, { color: colors.primary }]}>
                {aggregated.totalShortsBlocked + aggregated.totalWebsitesBlocked}×
              </Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>Waktu Terpakai</Text>
              <Text style={styles.summaryValue}>
                {formatDurationMinutes(aggregated.totalUsedMinutes)}
              </Text>
            </View>
          </View>

          {/* 7-Day Trend Bar Chart */}
          <View style={styles.chartCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Tren Pemakaian 7 Hari Terakhir</Text>
              {totalBudgetMinutes > 0 ? (
                <Text style={styles.cardSubBadge}>
                  Kuota {formatDurationMinutes(totalBudgetMinutes)}/hari
                </Text>
              ) : null}
            </View>

            <View style={styles.barsRow}>
              {last7DaysBars.map((bar) => {
                const heightPct = Math.max(
                  bar.usedMinutes > 0 ? 8 : 3,
                  Math.round((bar.usedMinutes / maxBarMinutes) * 100),
                );
                const isOver =
                  bar.budgetMinutes > 0 && bar.usedMinutes > bar.budgetMinutes;
                const barFillColor =
                  bar.usedMinutes === 0
                    ? colors.border
                    : isOver
                      ? colors.shield
                      : colors.primary;

                return (
                  <View key={bar.iso} style={styles.barCol}>
                    <Text style={styles.barMinutesTop}>
                      {bar.usedMinutes > 0 ? `${bar.usedMinutes}m` : '–'}
                    </Text>
                    <View style={styles.barTrackVertical}>
                      <View
                        style={[
                          styles.barFillVertical,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: barFillColor,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barDayLabel,
                        bar.iso === todayIso && {
                          color: colors.primary,
                          fontWeight: '700',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {bar.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Short-Feed Interception Breakdown */}
          <View style={styles.chartCard}>
            <Text style={styles.cardTitle}>Intervensi Short Feeds</Text>
            {shortFeedPlatforms.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada aplikasi Short-Feed terinstal di perangkat ini.
              </Text>
            ) : (
              <View style={styles.breakdownList}>
                {shortFeedPlatforms.map((meta) => {
                  const count = aggregated.perShortBlocked[meta.id] ?? 0;
                  return (
                    <View key={meta.id} style={styles.breakdownRow}>
                      <View style={styles.breakdownLeft}>
                        <AppBadgeIcon
                          iconName={meta.iconName}
                          color={meta.color}
                          iconUri={meta.iconUri}
                          size={28}
                          iconSize={15}
                          borderRadius={8}
                        />
                        <Text style={styles.breakdownName}>{meta.name}</Text>
                      </View>
                      <Text style={styles.breakdownValue}>{count}× ditahan</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Per-App Usage Breakdown */}
          <View style={styles.chartCard}>
            <Text style={styles.cardTitle}>Rincian Durasi per Aplikasi</Text>
            {aggregated.appBreakdown.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada catatan durasi aplikasi pada rentang waktu ini.
              </Text>
            ) : (
              <View style={styles.breakdownList}>
                {aggregated.appBreakdown.map((item) => {
                  const sharePct =
                    aggregated.totalUsedMinutes > 0
                      ? Math.min(
                          100,
                          Math.round((item.minutes / aggregated.totalUsedMinutes) * 100),
                        )
                      : 0;
                  return (
                    <View key={item.packageName} style={styles.appStatItem}>
                      <View style={styles.breakdownRow}>
                        <View style={styles.breakdownLeft}>
                          <AppBadgeIcon
                            iconName={item.iconName}
                            color={item.color}
                            iconUri={item.iconUri}
                            size={28}
                            iconSize={15}
                            borderRadius={8}
                          />
                          <Text style={styles.breakdownName}>{item.appName}</Text>
                        </View>
                        <Text style={styles.breakdownValue}>
                          {formatDurationMinutes(item.minutes)} • {item.opens}× buka
                        </Text>
                      </View>
                      <View style={styles.miniBarTrack}>
                        <View
                          style={[
                            styles.miniBarFill,
                            { width: `${Math.max(5, sharePct)}%`, backgroundColor: item.color },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: 16,
      paddingBottom: 32,
      gap: 14,
    },
    modeSwitchRow: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      gap: 4,
    },
    modeBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 9,
    },
    modeBtnActive: {
      backgroundColor: colors.primaryLight,
    },
    modeBtnText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    modeBtnTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    periodChipsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    periodChip: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    periodChipSelected: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    periodChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    periodChipTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    summaryRow: {
      flexDirection: 'row',
      gap: 9,
    },
    summaryBox: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
      alignItems: 'center',
      gap: 4,
    },
    summaryLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    summaryValue: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    chartCard: {
      backgroundColor: colors.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      gap: 13,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    cardTitle: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.text,
    },
    cardSubBadge: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      fontVariant: ['tabular-nums'],
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 156,
      gap: 6,
      paddingTop: 8,
    },
    barCol: {
      flex: 1,
      alignItems: 'center',
      height: '100%',
      gap: 6,
    },
    barMinutesTop: {
      fontSize: 10,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    barTrackVertical: {
      flex: 1,
      width: 18,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    barFillVertical: {
      width: '100%',
      borderRadius: 999,
    },
    barDayLabel: {
      fontSize: 10,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    breakdownList: {
      gap: 10,
    },
    appStatItem: {
      gap: 6,
    },
    breakdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    breakdownLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    smallIconBadge: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    breakdownName: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
    },
    breakdownValue: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    miniBarTrack: {
      height: 5,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      overflow: 'hidden',
    },
    miniBarFill: {
      height: '100%',
      borderRadius: 999,
    },
    emptyText: {
      fontSize: 12.5,
      color: colors.textMuted,
      textAlign: 'center',
      paddingVertical: 12,
    },
  });
