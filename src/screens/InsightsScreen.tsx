import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentRef, memo, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadgeIcon } from '../components/AppBadgeIcon';
import { BottomSheetModal, BottomSheetSaveButton, BottomSheetScrollView } from '../components/BottomSheetModal';
import { DisciplineCalendar } from '../components/DisciplineCalendar';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { lookupCatalogAppMeta } from '../services/storage';
import {
  AppCategoryOverride,
  AppImpactTier,
  AppLimitRule,
  AppSubCategory,
  DailyFocusLog,
  InsightsPeriodMode,
  InstalledAppInfo,
} from '../types/blocker';
import {
  classifyAppUsage,
  IMPACT_TIER_LIST,
  SUB_CATEGORY_META,
} from '../utils/appCategorizer';
import { triggerSubtleFeedback } from '../utils/haptics';
import {
  countAppBlocksForLog,
  countShortBlocksForLog,
  countWebsiteBlocksForLog,
  formatDateShortId,
  formatDayMonthShortId,
  formatDurationMinutes,
  getOffsetIsoDate,
  sumRecordValues,
} from '../utils/timeFormat';

interface InsightsScreenProps {
  dailyLogs: Record<string, DailyFocusLog>;
  appRules: AppLimitRule[];
  installedApps: InstalledAppInfo[];
  appCategoryOverrides?: Record<string, AppCategoryOverride>;
  onUpdateAppCategory?: (packageName: string, override: AppCategoryOverride | null) => void;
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

interface AppUsageItem {
  packageName: string;
  appName: string;
  iconName: string;
  color: string;
  iconUri: string | null;
  minutes: number;
  opens: number;
  tier: AppImpactTier;
  subCategory: AppSubCategory;
  isOverridden: boolean;
}

interface SubCategoryBucket {
  subCategory: AppSubCategory;
  icon: keyof typeof Ionicons.glyphMap;
  totalMinutes: number;
  apps: AppUsageItem[];
}

interface TierGroupBucket {
  tier: AppImpactTier;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  totalMinutes: number;
  sharePct: number;
  subCategories: SubCategoryBucket[];
}

const SUB_CATEGORY_ICON_MAP = new Map(SUB_CATEGORY_META.map((s) => [s.key, s.icon]));

export const InsightsScreen = memo(function InsightsScreen({
  dailyLogs,
  appRules,
  installedApps,
  appCategoryOverrides,
  onUpdateAppCategory,
  todayIso,
  totalBudgetMinutes,
  streakDays,
  scrollToTopSignal,
}: InsightsScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [period, setPeriod] = useState<InsightsPeriodMode>('7d');
  const [selectedDateIso, setSelectedDateIso] = useState<string | null>(null);
  const [tierFilter, setTierFilter] = useState<'all' | AppImpactTier>('all');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Reclassify modal state
  const [editingApp, setEditingApp] = useState<AppUsageItem | null>(null);
  const [draftTier, setDraftTier] = useState<AppImpactTier>('neutral');
  const [draftSub, setDraftSub] = useState<AppSubCategory>('Lainnya');

  useEffect(() => {
    if (!scrollToTopSignal) return;
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }, [scrollToTopSignal]);

  const toggleCollapseKey = (key: string) => {
    triggerSubtleFeedback(8);
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch {
      // Ignore if unsupported
    }
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openCategoryEditor = (item: AppUsageItem) => {
    if (!onUpdateAppCategory) return;
    triggerSubtleFeedback(8);
    setEditingApp(item);
    setDraftTier(item.tier);
    setDraftSub(item.subCategory);
  };

  const getTierColor = (tier: AppImpactTier): string => {
    if (tier === 'distracting') return colors.shield;
    if (tier === 'productive') return colors.safe;
    return colors.neutral;
  };

  const getTierBg = (tier: AppImpactTier): string => {
    if (tier === 'distracting') return colors.shieldBg;
    if (tier === 'productive') return colors.safeBg;
    return colors.neutralBg;
  };

  const matchingLogs = useMemo(() => {
    if (selectedDateIso) {
      return dailyLogs[selectedDateIso] ? [dailyLogs[selectedDateIso]] : [];
    }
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
  }, [dailyLogs, period, selectedDateIso, todayIso]);

  const aggregated = useMemo(() => {
    let totalUsageSeconds = 0;
    let totalAppsBlocked = 0;
    let totalWebsitesBlocked = 0;
    let totalShortsBlocked = 0;
    let totalFocusSessions = 0;
    let totalFocusMinutes = 0;
    let totalPauseCount = 0;
    let totalPauseMinutes = 0;
    const perPkgSeconds: Record<string, number> = {};
    const perPkgOpens: Record<string, number> = {};

    for (const log of matchingLogs) {
      totalUsageSeconds += sumRecordValues(log.usageSecondsByPkg);
      totalAppsBlocked += countAppBlocksForLog(log);
      totalWebsitesBlocked += countWebsiteBlocksForLog(log);
      totalShortsBlocked += countShortBlocksForLog(log);
      totalFocusSessions += log.focusSessionsCompleted;
      totalFocusMinutes += log.focusSessionMinutes;
      totalPauseCount += log.pauseCount ?? 0;
      totalPauseMinutes += log.pauseMinutes ?? 0;

      for (const [pkg, sec] of Object.entries(log.usageSecondsByPkg)) {
        perPkgSeconds[pkg] = (perPkgSeconds[pkg] ?? 0) + (sec || 0);
      }
      for (const [pkg, cnt] of Object.entries(log.opensByPkg)) {
        perPkgOpens[pkg] = (perPkgOpens[pkg] ?? 0) + (cnt || 0);
      }
    }

    const ruleMap = new Map(appRules.map((r) => [r.packageName, r]));
    const installedMap = new Map(installedApps.map((a) => [a.packageName, a]));
    const appBreakdown: AppUsageItem[] = Object.entries(perPkgSeconds)
      .filter(([pkg, sec]) => sec >= 30 && !IGNORED_BREAKDOWN_PACKAGES.has(pkg))
      .map(([pkg, sec]) => {
        const rule = ruleMap.get(pkg);
        const installed = installedMap.get(pkg);
        const meta = lookupCatalogAppMeta(pkg, installed?.appName || rule?.appName);
        const appName = installed?.appName || rule?.appName || meta.appName;
        const classification = classifyAppUsage(
          pkg,
          appName,
          installed?.categoryLabel ?? meta.categoryLabel,
          Boolean(rule?.isActive),
          appCategoryOverrides,
        );
        return {
          packageName: pkg,
          appName,
          iconName: rule?.iconName || meta.iconName,
          color: rule?.color || meta.color,
          iconUri: installed?.iconUri ?? rule?.iconUri ?? null,
          minutes: Math.max(1, Math.round(sec / 60)),
          opens: perPkgOpens[pkg] ?? 0,
          tier: classification.tier,
          subCategory: classification.subCategory,
          isOverridden: classification.isOverridden,
        };
      })
      .sort((a, b) => b.minutes - a.minutes);

    const breakdownTotalMinutes = appBreakdown.reduce((sum, item) => sum + item.minutes, 0);

    const tierGroups: TierGroupBucket[] = IMPACT_TIER_LIST.map((tierMeta) => {
      const itemsInTier = appBreakdown.filter((item) => item.tier === tierMeta.key);
      const subMap = new Map<AppSubCategory, AppUsageItem[]>();
      for (const item of itemsInTier) {
        const existing = subMap.get(item.subCategory) ?? [];
        existing.push(item);
        subMap.set(item.subCategory, existing);
      }

      const subCategories: SubCategoryBucket[] = Array.from(subMap.entries())
        .map(([subCategory, apps]) => ({
          subCategory,
          icon: SUB_CATEGORY_ICON_MAP.get(subCategory) ?? 'apps-outline',
          totalMinutes: apps.reduce((acc, a) => acc + a.minutes, 0),
          apps: [...apps].sort((a, b) => b.minutes - a.minutes),
        }))
        .sort((a, b) => b.totalMinutes - a.totalMinutes);

      const tierMinutes = subCategories.reduce((acc, s) => acc + s.totalMinutes, 0);
      const sharePct =
        breakdownTotalMinutes > 0
          ? Math.round((tierMinutes / breakdownTotalMinutes) * 100)
          : 0;

      return {
        tier: tierMeta.key,
        label: tierMeta.label,
        icon: tierMeta.icon,
        totalMinutes: tierMinutes,
        sharePct,
        subCategories,
      };
    });

    return {
      totalUsedMinutes: Math.floor(totalUsageSeconds / 60),
      totalAppsBlocked,
      totalWebsitesBlocked,
      totalShortsBlocked,
      totalFocusSessions,
      totalFocusMinutes,
      totalPauseCount,
      totalPauseMinutes,
      appBreakdown,
      breakdownTotalMinutes,
      tierGroups,
    };
  }, [matchingLogs, appRules, installedApps, appCategoryOverrides]);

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

  const visibleTierGroups = useMemo(() => {
    if (tierFilter === 'all') {
      return aggregated.tierGroups.filter((t) => t.subCategories.length > 0);
    }
    return aggregated.tierGroups.filter((t) => t.tier === tierFilter && t.subCategories.length > 0);
  }, [aggregated.tierGroups, tierFilter]);

  const selectedPeriodLabel = selectedDateIso
    ? formatDateShortId(selectedDateIso)
    : (PERIOD_OPTIONS.find((opt) => opt.key === period)?.label ?? '7 Hari');

  return (
    <ScrollView
      ref={scrollViewRef}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* 1. Kalender Disiplin */}
      <DisciplineCalendar
        dailyLogs={dailyLogs}
        todayIso={todayIso}
        fallbackBudgetMinutes={totalBudgetMinutes}
        streakDays={streakDays}
        selectedIso={selectedDateIso}
        onSelectDate={(iso) => {
          setSelectedDateIso((prev) => (prev === iso ? null : iso));
        }}
      />

      {/* 2. Filter Rentang Waktu: Hari Ini, 7 Hari, 30 Hari, Semua */}
      <View style={styles.periodChipsRow}>
        {PERIOD_OPTIONS.map((opt) => {
          const selected = selectedDateIso === null && period === opt.key;
          return (
            <Pressable
              key={opt.key}
              style={[styles.periodChip, selected && styles.periodChipSelected]}
              onPress={() => {
                triggerSubtleFeedback(8);
                setSelectedDateIso(null);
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

      {/* 3. Rincian (Menyesuaikan Filter Dipilih) */}
      <View style={styles.chartCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Rincian</Text>
          <Text style={styles.cardSubBadge}>{selectedPeriodLabel}</Text>
        </View>

        <View style={styles.summaryRow}>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>App Ditahan</Text>
            <Text style={styles.summaryValue}>
              {aggregated.totalAppsBlocked}×
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Web Ditahan</Text>
            <Text style={styles.summaryValue}>
              {aggregated.totalWebsitesBlocked}×
            </Text>
          </View>
          <View style={styles.summaryBox}>
            <Text style={styles.summaryLabel}>Short Ditahan</Text>
            <Text style={[styles.summaryValue, { color: colors.primary }]}>
              {aggregated.totalShortsBlocked}×
            </Text>
          </View>
        </View>

        <View style={styles.summaryRow}>
          {aggregated.tierGroups.map((tg) => (
            <View key={`rincian-${tg.tier}`} style={styles.summaryBox}>
              <View style={styles.tierMiniLabelRow}>
                <View
                  style={[styles.tierMiniDot, { backgroundColor: getTierColor(tg.tier) }]}
                />
                <Text style={styles.summaryLabel} numberOfLines={1}>
                  {tg.label}
                </Text>
              </View>
              <Text style={[styles.summaryValue, { color: getTierColor(tg.tier) }]}>
                {formatDurationMinutes(tg.totalMinutes)}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.detailFooter}>
          Total layar {formatDurationMinutes(aggregated.totalUsedMinutes)}
          {aggregated.totalFocusSessions > 0 ? (
            <>
              {' • '}
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                {aggregated.totalFocusSessions} sesi fokus (
                {formatDurationMinutes(aggregated.totalFocusMinutes)})
              </Text>
            </>
          ) : null}
          {aggregated.totalPauseCount > 0 ? (
            <>
              {' • '}
              <Text style={{ color: colors.warning, fontWeight: '700' }}>
                {aggregated.totalPauseMinutes > 0
                  ? `Pause ${aggregated.totalPauseCount}× (${formatDurationMinutes(aggregated.totalPauseMinutes)})`
                  : `Pause ${aggregated.totalPauseCount}×`}
              </Text>
            </>
          ) : null}
        </Text>
      </View>

      {/* 4. Tren Pemakaian 7 Hari Terakhir */}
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

      {/* 5. Kategori & Rincian Aplikasi */}
          <View style={styles.chartCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Kategori & Rincian Aplikasi</Text>
              {aggregated.breakdownTotalMinutes > 0 ? (
                <Text style={styles.cardSubBadge}>
                  {formatDurationMinutes(aggregated.breakdownTotalMinutes)}
                </Text>
              ) : null}
            </View>

            {aggregated.appBreakdown.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada catatan durasi aplikasi pada rentang waktu ini.
              </Text>
            ) : (
              <>
                {/* 3-Segment Proportional Balance Bar */}
                <View style={styles.stackedTrack}>
                  {aggregated.tierGroups.map((tg) =>
                    tg.totalMinutes > 0 ? (
                      <View
                        key={`bar-${tg.tier}`}
                        style={{
                          flex: tg.totalMinutes,
                          backgroundColor: getTierColor(tg.tier),
                        }}
                      />
                    ) : null,
                  )}
                </View>

                {/* Tier Filter Strip */}
                <View style={styles.tierSummaryGrid}>
                  {aggregated.tierGroups.map((tg) => {
                    const selected = tierFilter === tg.tier;
                    const tierColor = getTierColor(tg.tier);
                    const tierBg = getTierBg(tg.tier);
                    return (
                      <Pressable
                        key={tg.tier}
                        style={[
                          styles.tierSummaryTile,
                          selected && {
                            borderColor: tierColor,
                            backgroundColor: tierBg,
                          },
                        ]}
                        onPress={() => {
                          triggerSubtleFeedback(8);
                          setTierFilter((prev) => (prev === tg.tier ? 'all' : tg.tier));
                        }}
                      >
                        <View style={styles.tierTileHeader}>
                          <View style={[styles.tierDot, { backgroundColor: tierColor }]} />
                          <Text style={styles.tierTileLabel} numberOfLines={1}>
                            {tg.label}
                          </Text>
                        </View>
                        <Text style={[styles.tierTileVal, { color: tierColor }]}>
                          {formatDurationMinutes(tg.totalMinutes)}
                        </Text>
                        <Text style={styles.tierTilePct}>{tg.sharePct}%</Text>
                      </Pressable>
                    );
                  })}
                </View>

                {onUpdateAppCategory ? (
                  <Text style={styles.categoryHint}>
                    Ketuk aplikasi untuk ubah kategori (Mengganggu / Netral / Produktivitas).
                  </Text>
                ) : null}

                {/* Collapsible Tiers & Sub-categories */}
                <View style={styles.tiersStack}>
                  {visibleTierGroups.length === 0 ? (
                    <Text style={styles.emptyText}>
                      Tidak ada aplikasi di kategori ini pada rentang waktu terpilih.
                    </Text>
                  ) : (
                    visibleTierGroups.map((tg) => {
                      const tierCollapsed = Boolean(collapsedSections[`tier:${tg.tier}`]);
                      const tierColor = getTierColor(tg.tier);
                      const tierBg = getTierBg(tg.tier);

                      return (
                        <View key={tg.tier} style={styles.tierBlock}>
                          <Pressable
                            style={styles.tierHeaderRow}
                            onPress={() => toggleCollapseKey(`tier:${tg.tier}`)}
                          >
                            <View style={styles.tierHeaderLeft}>
                              <View style={[styles.tierIconBadge, { backgroundColor: tierBg }]}>
                                <Ionicons name={tg.icon} size={15} color={tierColor} />
                              </View>
                              <Text style={styles.tierTitle}>{tg.label}</Text>
                              <Text style={[styles.tierSharePill, { color: tierColor }]}>
                                {tg.sharePct}%
                              </Text>
                            </View>
                            <View style={styles.tierHeaderRight}>
                              <Text style={styles.tierTotalText}>
                                {formatDurationMinutes(tg.totalMinutes)}
                              </Text>
                              <Ionicons
                                name={tierCollapsed ? 'chevron-down' : 'chevron-up'}
                                size={15}
                                color={colors.textMuted}
                              />
                            </View>
                          </Pressable>

                          {!tierCollapsed ? (
                            <View style={styles.subCatsWrap}>
                              {tg.subCategories.map((sub) => {
                                const subKey = `sub:${tg.tier}:${sub.subCategory}`;
                                const subCollapsed = Boolean(collapsedSections[subKey]);
                                const subPct =
                                  tg.totalMinutes > 0
                                    ? Math.round((sub.totalMinutes / tg.totalMinutes) * 100)
                                    : 0;

                                return (
                                  <View key={subKey} style={styles.subCatBox}>
                                    <Pressable
                                      style={styles.subCatHeader}
                                      onPress={() => toggleCollapseKey(subKey)}
                                    >
                                      <View style={styles.subCatLeft}>
                                        <Ionicons
                                          name={sub.icon}
                                          size={14}
                                          color={colors.textMuted}
                                        />
                                        <Text style={styles.subCatTitle}>{sub.subCategory}</Text>
                                        <Text style={styles.subCatCount}>
                                          ({sub.apps.length})
                                        </Text>
                                      </View>
                                      <View style={styles.tierHeaderRight}>
                                        <Text style={styles.subCatTotal}>
                                          {formatDurationMinutes(sub.totalMinutes)} • {subPct}%
                                        </Text>
                                        <Ionicons
                                          name={subCollapsed ? 'chevron-down' : 'chevron-up'}
                                          size={14}
                                          color={colors.textMuted}
                                        />
                                      </View>
                                    </Pressable>

                                    {!subCollapsed ? (
                                      <View style={styles.subAppsList}>
                                        {sub.apps.map((item) => {
                                          const sharePct =
                                            aggregated.breakdownTotalMinutes > 0
                                              ? Math.min(
                                                  100,
                                                  Math.round(
                                                    (item.minutes /
                                                      aggregated.breakdownTotalMinutes) *
                                                      100,
                                                  ),
                                                )
                                              : 0;
                                          return (
                                            <Pressable
                                              key={item.packageName}
                                              style={({ pressed }) => [
                                                styles.appStatItem,
                                                pressed && styles.pressedRow,
                                              ]}
                                              onPress={() => openCategoryEditor(item)}
                                            >
                                              <View style={styles.breakdownRow}>
                                                <View style={styles.breakdownLeft}>
                                                  <AppBadgeIcon
                                                    iconName={item.iconName}
                                                    color={item.color}
                                                    iconUri={item.iconUri}
                                                    size={26}
                                                    iconSize={14}
                                                    borderRadius={7}
                                                  />
                                                  <Text
                                                    style={styles.breakdownName}
                                                    numberOfLines={1}
                                                  >
                                                    {item.appName}
                                                  </Text>
                                                </View>
                                                <Text style={styles.breakdownValue}>
                                                  {formatDurationMinutes(item.minutes)} •{' '}
                                                  {item.opens}×
                                                </Text>
                                              </View>
                                              <View style={styles.miniBarTrack}>
                                                <View
                                                  style={[
                                                    styles.miniBarFill,
                                                    {
                                                      width: `${Math.max(4, sharePct)}%`,
                                                      backgroundColor: tierColor,
                                                    },
                                                  ]}
                                                />
                                              </View>
                                            </Pressable>
                                          );
                                        })}
                                      </View>
                                    ) : null}
                                  </View>
                                );
                              })}
                            </View>
                          ) : null}
                        </View>
                      );
                    })
                  )}
                </View>
              </>
            )}
          </View>

      {/* Reclassify App Category Modal */}
      <BottomSheetModal
        visible={Boolean(editingApp)}
        onClose={() => setEditingApp(null)}
        title={editingApp ? `Kategori ${editingApp.appName}` : 'Ubah Kategori'}
        subtitle="Atur kelompok dampak fokus & sub-bab aplikasi di statistik"
        icon="pricetags-outline"
        footer={
          editingApp ? (
            <View style={styles.modalFooterGap}>
              <BottomSheetSaveButton
                label="Simpan Kategori"
                onPress={() => {
                  onUpdateAppCategory?.(editingApp.packageName, {
                    tier: draftTier,
                    subCategory: draftSub,
                  });
                  setEditingApp(null);
                }}
              />
              {editingApp.isOverridden ? (
                <Pressable
                  style={styles.resetCatBtn}
                  onPress={() => {
                    onUpdateAppCategory?.(editingApp.packageName, null);
                    setEditingApp(null);
                  }}
                >
                  <Text style={styles.resetCatText}>Kembalikan ke Deteksi Otomatis</Text>
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
      >
        <BottomSheetScrollView contentContainerStyle={styles.modalBody}>
          <View style={styles.modalGroup}>
            <Text style={styles.modalLabel}>Kategori Fokus</Text>
            <View style={styles.modalTierCol}>
              {IMPACT_TIER_LIST.map((opt) => {
                const selected = draftTier === opt.key;
                const c = getTierColor(opt.key);
                const bg = getTierBg(opt.key);
                return (
                  <Pressable
                    key={opt.key}
                    style={[
                      styles.modalTierCard,
                      selected && { borderColor: c, backgroundColor: bg },
                    ]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setDraftTier(opt.key);
                    }}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={18}
                      color={selected ? c : colors.textMuted}
                    />
                    <View style={styles.modalTierTextCol}>
                      <Text style={[styles.modalTierTitle, selected && { color: c }]}>
                        {opt.label}
                      </Text>
                      <Text style={styles.modalTierSub}>{opt.shortDesc}</Text>
                    </View>
                    {selected ? <Ionicons name="checkmark-circle" size={18} color={c} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.modalGroup}>
            <Text style={styles.modalLabel}>Sub-bab Aplikasi</Text>
            <View style={styles.subChipsWrap}>
              {SUB_CATEGORY_META.map((subOpt) => {
                const selected = draftSub === subOpt.key;
                return (
                  <Pressable
                    key={subOpt.key}
                    style={[styles.subChip, selected && styles.subChipActive]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setDraftSub(subOpt.key);
                    }}
                  >
                    <Ionicons
                      name={subOpt.icon}
                      size={14}
                      color={selected ? colors.primary : colors.textMuted}
                    />
                    <Text style={[styles.subChipText, selected && styles.subChipTextActive]}>
                      {subOpt.key}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </ScrollView>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: 16,
      paddingBottom: 32,
      gap: 14,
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
      gap: 8,
    },
    summaryBox: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      alignItems: 'center',
      gap: 3,
    },
    summaryLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    tierMiniLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    tierMiniDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    summaryValue: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    detailFooter: {
      fontSize: 11.5,
      color: colors.textMuted,
      textAlign: 'center',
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
    stackedTrack: {
      flexDirection: 'row',
      height: 9,
      borderRadius: 999,
      overflow: 'hidden',
      backgroundColor: colors.surfaceElevated,
      gap: 2,
    },
    tierSummaryGrid: {
      flexDirection: 'row',
      gap: 7,
    },
    tierSummaryTile: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 8,
      paddingVertical: 8,
      gap: 3,
    },
    tierTileHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    tierDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    tierTileLabel: {
      flex: 1,
      fontSize: 10.5,
      fontWeight: '700',
      color: colors.text,
    },
    tierTileVal: {
      fontSize: 13,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    tierTilePct: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    categoryHint: {
      fontSize: 11,
      color: colors.textMuted,
    },
    tiersStack: {
      gap: 10,
    },
    tierBlock: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
      gap: 9,
    },
    tierHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    tierHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      flex: 1,
    },
    tierIconBadge: {
      width: 26,
      height: 26,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tierTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    tierSharePill: {
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    tierHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    tierTotalText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    subCatsWrap: {
      gap: 8,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    subCatBox: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 9,
      gap: 8,
    },
    subCatHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    subCatLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    subCatTitle: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.text,
    },
    subCatCount: {
      fontSize: 11,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    subCatTotal: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    subAppsList: {
      gap: 8,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    appStatItem: {
      gap: 5,
    },
    pressedRow: {
      opacity: 0.72,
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
    breakdownName: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
    },
    breakdownValue: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    miniBarTrack: {
      height: 4,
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
    modalBody: {
      padding: 20,
      gap: 16,
    },
    modalGroup: {
      gap: 8,
    },
    modalLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    modalTierCol: {
      gap: 8,
    },
    modalTierCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 11,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalTierTextCol: {
      flex: 1,
      gap: 2,
    },
    modalTierTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    modalTierSub: {
      fontSize: 11,
      color: colors.textMuted,
    },
    subChipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    subChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    subChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    subChipTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    modalFooterGap: {
      gap: 8,
    },
    resetCatBtn: {
      alignItems: 'center',
      paddingVertical: 8,
    },
    resetCatText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.primary,
    },
  });
