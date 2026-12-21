import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentRef, useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadgeIcon } from '../components/AppBadgeIcon';
import { AppLimitCard } from '../components/AppLimitCard';
import { FocusBudgetDial } from '../components/FocusBudgetDial';
import { GroupLimitCard } from '../components/GroupLimitCard';
import { ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { StrictnessLevel } from '../services/commitmentLock';
import {
  AppLimitGroup,
  AppLimitRule,
  DailyFocusLog,
  FocusSchedule,
  InstalledAppInfo,
  QuickFocusSession,
  ShortFeedPlatformId,
  ShortFeedRule,
} from '../types/blocker';
import { isScheduleActiveNow } from '../utils/timeFormat';

interface FocusDashboardScreenProps {
  masterEnabled: boolean;
  nativeAvailable: boolean;
  coreReady: boolean;
  missingCoreCount: number;
  totalBudgetMinutes: number;
  usedMinutesToday: number;
  remainingBudgetMinutes: number;
  shortsBlockedToday: number;
  savedMinutesToday: number;
  streakDays: number;
  strictnessLevel: StrictnessLevel;
  quickFocus: QuickFocusSession;
  quickFocusRemainingMs: number;
  appRules: AppLimitRule[];
  groups: AppLimitGroup[];
  schedules: FocusSchedule[];
  installedApps: InstalledAppInfo[];
  shortFeedPlatforms: ShortFeedPlatformMeta[];
  shortFeedRules: ShortFeedRule[];
  todayLog: DailyFocusLog;
  scrollToTopSignal: number;
  onOpenPermissions: () => void;
  onToggleMaster: () => void;
  onOpenQuickFocus: () => void;
  onOpenAddRule: () => void;
  onEditAppRule: (rule: AppLimitRule) => void;
  onToggleAppRule: (rule: AppLimitRule) => void;
  onEditGroup: (group: AppLimitGroup) => void;
  onToggleGroup: (group: AppLimitGroup) => void;
  onToggleShortFeed: (platformId: ShortFeedPlatformId) => void;
  onNavigateToShortFeeds: () => void;
  onNavigateToAllRules: () => void;
  onNavigateToInsights: () => void;
}

export function FocusDashboardScreen({
  masterEnabled,
  nativeAvailable,
  coreReady,
  missingCoreCount,
  totalBudgetMinutes,
  usedMinutesToday,
  remainingBudgetMinutes,
  shortsBlockedToday,
  savedMinutesToday,
  streakDays,
  strictnessLevel,
  quickFocus,
  quickFocusRemainingMs,
  appRules,
  groups,
  schedules,
  installedApps,
  shortFeedPlatforms,
  shortFeedRules,
  todayLog,
  scrollToTopSignal,
  onOpenPermissions,
  onToggleMaster,
  onOpenQuickFocus,
  onOpenAddRule,
  onEditAppRule,
  onToggleAppRule,
  onEditGroup,
  onToggleGroup,
  onToggleShortFeed,
  onNavigateToShortFeeds,
  onNavigateToAllRules,
  onNavigateToInsights,
}: FocusDashboardScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!scrollToTopSignal) return;
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }, [scrollToTopSignal]);

  const shortRuleMap = useMemo(
    () => new Map(shortFeedRules.map((r) => [r.platformId, r])),
    [shortFeedRules],
  );

  const activeShortCount = useMemo(
    () => shortFeedPlatforms.filter((p) => shortRuleMap.get(p.id)?.enabled).length,
    [shortFeedPlatforms, shortRuleMap],
  );

  return (
    <ScrollView
      ref={scrollViewRef}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {nativeAvailable && !coreReady ? (
        <Pressable
          style={({ pressed }) => [styles.permBanner, pressed && styles.pressed]}
          onPress={onOpenPermissions}
          accessibilityRole="button"
          accessibilityLabel="Aktifkan izin mesin pemblokir"
        >
          <View style={styles.permIconBox}>
            <Ionicons name="shield-outline" size={19} color={colors.primary} />
          </View>
          <View style={styles.permContent}>
            <Text style={styles.permTitle}>
              Aktifkan {missingCoreCount} izin sistem agar perisai bekerja
            </Text>
            <Text style={styles.permSubtitle}>
              Diperlukan untuk memantau menit pemakaian & menutup Reels/Shorts otomatis.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </Pressable>
      ) : null}

      <FocusBudgetDial
        masterEnabled={masterEnabled}
        totalBudgetMinutes={totalBudgetMinutes}
        usedMinutesToday={usedMinutesToday}
        remainingBudgetMinutes={remainingBudgetMinutes}
        shortsBlockedToday={shortsBlockedToday}
        savedMinutesToday={savedMinutesToday}
        streakDays={streakDays}
        strictnessLevel={strictnessLevel}
        quickFocus={quickFocus}
        quickFocusRemainingMs={quickFocusRemainingMs}
        onToggleMaster={onToggleMaster}
        onPressShortsMetric={onNavigateToShortFeeds}
        onPressSavedMetric={onNavigateToInsights}
        onPressQuickFocus={onOpenQuickFocus}
      />

      <Pressable
        style={({ pressed }) => [styles.primaryCtaBtn, pressed && styles.pressed]}
        onPress={onOpenQuickFocus}
      >
        <Ionicons
          name={quickFocus.active ? 'flame' : 'shield-checkmark'}
          size={19}
          color="#FFFFFF"
        />
        <Text style={styles.primaryCtaText}>
          {quickFocus.active ? 'Lihat Sesi Fokus Berjalan' : 'Mulai Sesi Fokus Instan'}
        </Text>
      </Pressable>

      {/* Quick Short-Feed Shield Bento Grid */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleGroup}>
          <Ionicons name="flash-off-outline" size={18} color={colors.primary} />
          <Text style={styles.sectionTitle}>Perisai Short Feeds</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>
              {activeShortCount}/{shortFeedPlatforms.length}
            </Text>
          </View>
        </View>
        <Pressable onPress={onNavigateToShortFeeds} hitSlop={8}>
          <Text style={styles.linkText}>Atur Mode</Text>
        </Pressable>
      </View>

      {shortFeedPlatforms.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptySubtitle}>
            Tidak ada aplikasi Short-Feed (Instagram, YouTube, TikTok, Facebook) yang terinstal di perangkat ini.
          </Text>
        </View>
      ) : (
        <View style={styles.shortGrid}>
          {shortFeedPlatforms.map((meta) => {
            const rule = shortRuleMap.get(meta.id);
            const enabled = Boolean(rule?.enabled);
            const blockedCount = todayLog.shortBlockedByPlatform[meta.id] ?? 0;
            return (
              <Pressable
                key={meta.id}
                style={({ pressed }) => [
                  styles.shortTile,
                  enabled && styles.shortTileActive,
                  pressed && styles.pressed,
                ]}
                onPress={() => onToggleShortFeed(meta.id)}
                accessibilityRole="switch"
                accessibilityState={{ checked: enabled }}
                accessibilityLabel={`Toggle blokir ${meta.name}`}
              >
                <View style={styles.shortTileTop}>
                  <AppBadgeIcon
                    iconName={meta.iconName}
                    color={meta.color}
                    iconUri={meta.iconUri}
                    size={30}
                    iconSize={16}
                    borderRadius={9}
                  />
                  <View
                    style={[
                      styles.miniStatusDot,
                      { backgroundColor: enabled ? colors.primary : colors.border },
                    ]}
                  />
                </View>
                <Text style={styles.shortTileName} numberOfLines={1}>
                  {meta.name}
                </Text>
                <Text
                  style={[
                    styles.shortTileStatus,
                    enabled && { color: colors.primary, fontWeight: '700' },
                  ]}
                  numberOfLines={1}
                >
                  {enabled
                    ? rule?.mode === 'allowance'
                      ? `Kuota ${rule.allowanceMinutes}m/hari`
                      : blockedCount > 0
                        ? `Ditahan ${blockedCount}×`
                        : 'Diblokir Penuh'
                    : 'Dibebaskan'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Active Shared Quota Groups */}
      {groups.some((g) => g.isActive) ? (
        <>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <Ionicons name="layers-outline" size={18} color={colors.primary} />
              <Text style={styles.sectionTitle}>Grup Kuota Gabungan</Text>
            </View>
            <Pressable onPress={onNavigateToAllRules} hitSlop={8}>
              <Text style={styles.linkText}>Kelola</Text>
            </Pressable>
          </View>

          <View style={styles.list}>
            {groups
              .filter((g) => g.isActive)
              .map((grp) => (
                <GroupLimitCard
                  key={grp.id}
                  group={grp}
                  usageSecondsByPkg={todayLog.usageSecondsByPkg}
                  installedApps={installedApps}
                  onPressEdit={onEditGroup}
                  onToggleActive={onToggleGroup}
                />
              ))}
          </View>
        </>
      ) : null}

      {/* Monitored App Time Limits */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleGroup}>
          <Ionicons name="timer-outline" size={18} color={colors.primary} />
          <Text style={styles.sectionTitle}>Batas Waktu Aplikasi</Text>
        </View>
        <Pressable onPress={onNavigateToAllRules} hitSlop={8}>
          <Text style={styles.linkText}>Kelola Semua</Text>
        </Pressable>
      </View>

      {appRules.length === 0 ? (
        <View style={styles.emptyBox}>
          <View style={styles.emptyIconBadge}>
            <Ionicons name="hourglass-outline" size={24} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Belum ada aplikasi dibatasi</Text>
          <Text style={styles.emptySubtitle}>
            Pasang batas menit harian atau pemutus sesi pada aplikasi yang sering menyita waktumu.
          </Text>
          <Pressable style={styles.emptyActionBtn} onPress={onOpenAddRule}>
            <Ionicons name="add" size={16} color={colors.primary} />
            <Text style={styles.emptyActionText}>Tambah Batas Aplikasi</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.list}>
          {appRules.map((rule) => {
            const memberGroupNames = groups
              .filter((g) => g.isActive && g.packageNames.includes(rule.packageName))
              .map((g) => g.name);
            const matchingSchedules = schedules.filter(
              (s) => s.isActive && s.targetPackages.includes(rule.packageName),
            );
            const scheduleNames = matchingSchedules.map((s) => s.title);
            const isScheduledNow = schedules.some(
              (s) =>
                isScheduleActiveNow(s) &&
                (s.targetPackages.includes(rule.packageName) ||
                  (s.targetPackages.length === 0 && rule.isActive)),
            );
            return (
              <AppLimitCard
                key={rule.id}
                rule={rule}
                usedSecondsToday={todayLog.usageSecondsByPkg[rule.packageName] ?? 0}
                opensToday={todayLog.opensByPkg[rule.packageName] ?? 0}
                cooldownUntilMs={todayLog.cooldownUntilByPkg?.[rule.packageName] ?? 0}
                groupNames={memberGroupNames}
                scheduleNames={scheduleNames}
                isScheduledNow={isScheduledNow}
                onPressEdit={onEditAppRule}
                onToggleActive={onToggleAppRule}
              />
            );
          })}
        </View>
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
    permBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.primaryLight,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    permIconBox: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    permContent: {
      flex: 1,
      gap: 2,
    },
    permTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    permSubtitle: {
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.textMuted,
    },
    primaryCtaBtn: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 13,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primaryCtaText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.8,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 6,
    },
    sectionTitleGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
    },
    countBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    countBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    linkText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.primary,
    },
    shortGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    shortTile: {
      flexGrow: 1,
      minWidth: '46%',
      backgroundColor: colors.surface,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 6,
    },
    shortTileActive: {
      borderColor: colors.primary,
    },
    shortTileTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    shortTileIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    miniStatusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    shortTileName: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
      marginTop: 2,
    },
    shortTileStatus: {
      fontSize: 11.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    list: {
      gap: 10,
    },
    emptyBox: {
      backgroundColor: colors.surface,
      borderRadius: 13,
      padding: 22,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      gap: 6,
    },
    emptyIconBadge: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    emptySubtitle: {
      fontSize: 12.5,
      lineHeight: 18,
      color: colors.textMuted,
      textAlign: 'center',
    },
    emptyActionBtn: {
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    emptyActionText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
  });
