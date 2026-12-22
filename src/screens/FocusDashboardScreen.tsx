import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ComponentRef, memo, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppLimitCard } from '../components/AppLimitCard';
import {
  ActiveScheduleHeroInfo,
  FocusBudgetDial,
  TierSecondsBreakdown,
} from '../components/FocusBudgetDial';
import { GroupLimitCard } from '../components/GroupLimitCard';
import { ShortFeedShieldList } from '../components/ShortFeedShieldList';
import { DAY_SHORT_LABELS, ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { StrictnessLevel } from '../services/commitmentLock';
import { lookupCatalogAppMeta } from '../services/storage';
import {
  AppCategoryOverride,
  AppLimitGroup,
  AppLimitRule,
  DailyFocusLog,
  FacebookFeatureShields,
  FocusSchedule,
  InstalledAppInfo,
  InstagramFeatureShields,
  QuickFocusSession,
  ShortFeedMode,
  ShortFeedPlatformId,
  ShortFeedRule,
  TikTokFeatureShields,
} from '../types/blocker';
import { classifyAppUsage } from '../utils/appCategorizer';
import { triggerSubtleFeedback } from '../utils/haptics';
import {
  formatMinuteOfDay,
  getActiveScheduleProgress,
  isScheduleActiveNow,
} from '../utils/timeFormat';

const IGNORED_SCREEN_TIME_PACKAGES = new Set([
  'com.waferdev.appblocker',
  'com.android.systemui',
  'com.android.permissioncontroller',
  'com.google.android.permissioncontroller',
]);

const HOME_SECTIONS_STORAGE_KEY = '@app_blocker_home_sections_v1';

interface HomeSectionsExpanded {
  shorts: boolean;
  groups: boolean;
  schedules: boolean;
  apps: boolean;
}

const DEFAULT_SECTIONS_EXPANDED: HomeSectionsExpanded = {
  shorts: false,
  groups: false,
  schedules: false,
  apps: true,
};

interface SectionAccordionHeaderProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  badgeText?: string;
  expanded: boolean;
  onToggle: () => void;
  onManage: () => void;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
}

function SectionAccordionHeader({
  icon,
  title,
  badgeText,
  expanded,
  onToggle,
  onManage,
  colors,
  styles,
}: SectionAccordionHeaderProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.sectionHeaderCard,
        expanded && styles.sectionHeaderCardExpanded,
        pressed && styles.pressed,
      ]}
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={`Buka atau tutup bagian ${title}`}
    >
      <View style={styles.sectionTitleGroup}>
        <Ionicons
          name={icon}
          size={16}
          color={expanded ? colors.primary : colors.textMuted}
        />
        <Text style={styles.sectionTitle} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.sectionHeaderRight}>
        {expanded ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onManage();
            }}
            hitSlop={8}
          >
            <Text style={styles.linkText}>Atur</Text>
          </Pressable>
        ) : null}
        {badgeText ? (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{badgeText}</Text>
          </View>
        ) : null}
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={colors.textMuted}
        />
      </View>
    </Pressable>
  );
}

interface FocusDashboardScreenProps {
  masterEnabled: boolean;
  isShieldPaused: boolean;
  pauseRemainingMs: number;
  pauseDurationMinutes: number;
  nativeAvailable: boolean;
  coreReady: boolean;
  missingCoreCount: number;
  appsBlockedToday: number;
  websitesBlockedToday: number;
  shortsBlockedToday: number;
  streakDays: number;
  strictnessLevel: StrictnessLevel;
  quickFocus: QuickFocusSession;
  quickFocusRemainingMs: number;
  appRules: AppLimitRule[];
  groups: AppLimitGroup[];
  schedules: FocusSchedule[];
  installedApps: InstalledAppInfo[];
  appCategoryOverrides?: Record<string, AppCategoryOverride>;
  shortFeedPlatforms: ShortFeedPlatformMeta[];
  shortFeedRules: ShortFeedRule[];
  instagramFeatures: InstagramFeatureShields;
  facebookFeatures: FacebookFeatureShields;
  tiktokFeatures: TikTokFeatureShields;
  todayLog: DailyFocusLog;
  scrollToTopSignal: number;
  onOpenPermissions: () => void;
  onToggleMaster: () => void;
  onOpenQuickFocus: () => void;
  onOpenAddRule: () => void;
  onOpenAddWebsite: () => void;
  onEditAppRule: (rule: AppLimitRule) => void;
  onToggleAppRule: (rule: AppLimitRule) => void;
  onEditGroup: (group: AppLimitGroup) => void;
  onToggleGroup: (group: AppLimitGroup) => void;
  onEditSchedule: (schedule: FocusSchedule) => void;
  onToggleSchedule: (schedule: FocusSchedule) => void;
  onToggleShortFeed: (platformId: ShortFeedPlatformId) => void;
  onChangeShortFeedMode: (platformId: ShortFeedPlatformId, mode: ShortFeedMode) => void;
  onChangeShortFeedAllowance: (platformId: ShortFeedPlatformId, minutes: number) => void;
  onToggleInstagramFeature: (key: keyof InstagramFeatureShields) => void;
  onToggleFacebookFeature: (key: keyof FacebookFeatureShields) => void;
  onToggleTikTokFeature: (key: keyof TikTokFeatureShields) => void;
  onNavigateToShortFeeds: () => void;
  onNavigateToWebsites: () => void;
  onNavigateToSchedules: () => void;
  onNavigateToAllRules: () => void;
  onNavigateToInsights: () => void;
}

export const FocusDashboardScreen = memo(function FocusDashboardScreen({
  masterEnabled,
  isShieldPaused,
  pauseRemainingMs,
  pauseDurationMinutes,
  nativeAvailable,
  coreReady,
  missingCoreCount,
  appsBlockedToday,
  websitesBlockedToday,
  shortsBlockedToday,
  streakDays,
  strictnessLevel,
  quickFocus,
  quickFocusRemainingMs,
  appRules,
  groups,
  schedules,
  installedApps,
  appCategoryOverrides,
  shortFeedPlatforms,
  shortFeedRules,
  instagramFeatures,
  facebookFeatures,
  tiktokFeatures,
  todayLog,
  scrollToTopSignal,
  onOpenPermissions,
  onToggleMaster,
  onOpenQuickFocus,
  onOpenAddRule,
  onOpenAddWebsite,
  onEditAppRule,
  onToggleAppRule,
  onEditGroup,
  onToggleGroup,
  onEditSchedule,
  onToggleSchedule,
  onToggleShortFeed,
  onChangeShortFeedMode,
  onChangeShortFeedAllowance,
  onToggleInstagramFeature,
  onToggleFacebookFeature,
  onToggleTikTokFeature,
  onNavigateToShortFeeds,
  onNavigateToWebsites,
  onNavigateToSchedules,
  onNavigateToAllRules,
  onNavigateToInsights,
}: FocusDashboardScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [sectionsExpanded, setSectionsExpanded] = useState<HomeSectionsExpanded>(
    DEFAULT_SECTIONS_EXPANDED,
  );

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(HOME_SECTIONS_STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        const parsed = JSON.parse(raw) as Partial<HomeSectionsExpanded>;
        setSectionsExpanded({
          shorts: typeof parsed.shorts === 'boolean' ? parsed.shorts : DEFAULT_SECTIONS_EXPANDED.shorts,
          groups: typeof parsed.groups === 'boolean' ? parsed.groups : DEFAULT_SECTIONS_EXPANDED.groups,
          schedules:
            typeof parsed.schedules === 'boolean'
              ? parsed.schedules
              : DEFAULT_SECTIONS_EXPANDED.schedules,
          apps: typeof parsed.apps === 'boolean' ? parsed.apps : DEFAULT_SECTIONS_EXPANDED.apps,
        });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const toggleSection = (key: keyof HomeSectionsExpanded) => {
    triggerSubtleFeedback(8);
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch {
      // Ignore if layout animation is unsupported
    }
    setSectionsExpanded((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      void AsyncStorage.setItem(HOME_SECTIONS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    if (!scrollToTopSignal) return;
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }, [scrollToTopSignal]);

  const sortedGroups = useMemo(
    () => [...groups].sort((a, b) => Number(b.isActive) - Number(a.isActive)),
    [groups],
  );
  const activeGroupCount = useMemo(
    () => groups.filter((g) => g.isActive).length,
    [groups],
  );
  const sortedSchedules = useMemo(
    () =>
      [...schedules].sort((a, b) => {
        const liveDiff = Number(isScheduleActiveNow(b)) - Number(isScheduleActiveNow(a));
        if (liveDiff !== 0) return liveDiff;
        return Number(b.isActive) - Number(a.isActive);
      }),
    [schedules],
  );
  const activeScheduleCount = useMemo(
    () => schedules.filter((s) => s.isActive).length,
    [schedules],
  );
  const liveScheduleCount = useMemo(
    () => schedules.filter((s) => isScheduleActiveNow(s)).length,
    [schedules],
  );

  const activeScheduleHero = useMemo<ActiveScheduleHeroInfo | null>(() => {
    for (const sched of sortedSchedules) {
      const progress = getActiveScheduleProgress(sched);
      if (progress) {
        return {
          title: sched.title,
          endMinuteOfDay: sched.endMinuteOfDay,
          remainingMinutes: progress.remainingMinutes,
          totalMinutes: progress.totalMinutes,
        };
      }
    }
    return null;
  }, [sortedSchedules]);

  const tierBreakdown = useMemo<TierSecondsBreakdown>(() => {
    const ruleMap = new Map(appRules.map((r) => [r.packageName, r]));
    const installedMap = new Map(installedApps.map((a) => [a.packageName, a]));
    let productiveSeconds = 0;
    let neutralSeconds = 0;
    let distractingSeconds = 0;

    for (const [pkg, sec] of Object.entries(todayLog.usageSecondsByPkg)) {
      if (!sec || sec < 15 || IGNORED_SCREEN_TIME_PACKAGES.has(pkg)) continue;
      const rule = ruleMap.get(pkg);
      const installed = installedMap.get(pkg);
      const meta = lookupCatalogAppMeta(pkg, installed?.appName || rule?.appName);
      const appName = installed?.appName || rule?.appName || meta.appName;
      const { tier } = classifyAppUsage(
        pkg,
        appName,
        installed?.categoryLabel ?? meta.categoryLabel,
        Boolean(rule?.isActive),
        appCategoryOverrides,
      );
      if (tier === 'productive') productiveSeconds += sec;
      else if (tier === 'distracting') distractingSeconds += sec;
      else neutralSeconds += sec;
    }

    return { productiveSeconds, neutralSeconds, distractingSeconds };
  }, [todayLog.usageSecondsByPkg, appRules, installedApps, appCategoryOverrides]);
  const activeAppRuleCount = useMemo(
    () => appRules.filter((r) => r.isActive).length,
    [appRules],
  );

  const shortRuleMap = useMemo(
    () => new Map(shortFeedRules.map((r) => [r.platformId, r])),
    [shortFeedRules],
  );

  const activeShortCount = useMemo(
    () =>
      shortFeedPlatforms.filter((p) => {
        if (shortRuleMap.get(p.id)?.enabled) return true;
        if (p.id === 'instagram_reels') {
          return (
            instagramFeatures.blockExplore ||
            instagramFeatures.blockStories ||
            instagramFeatures.blockSuggestions
          );
        }
        if (p.id === 'facebook_reels') {
          return facebookFeatures.blockStories;
        }
        if (p.id === 'tiktok') {
          return tiktokFeatures.blockStories;
        }
        return false;
      }).length,
    [shortFeedPlatforms, shortRuleMap, instagramFeatures, facebookFeatures, tiktokFeatures],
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
        isShieldPaused={isShieldPaused}
        pauseRemainingMs={pauseRemainingMs}
        pauseDurationMinutes={pauseDurationMinutes}
        needsPermissionSetup={nativeAvailable && !coreReady}
        tierBreakdown={tierBreakdown}
        activeSchedule={activeScheduleHero}
        appsBlockedToday={appsBlockedToday}
        websitesBlockedToday={websitesBlockedToday}
        shortsBlockedToday={shortsBlockedToday}
        streakDays={streakDays}
        strictnessLevel={strictnessLevel}
        quickFocus={quickFocus}
        quickFocusRemainingMs={quickFocusRemainingMs}
        onToggleMaster={onToggleMaster}
        onOpenPermissions={onOpenPermissions}
        onPressAppsMetric={onNavigateToAllRules}
        onPressWebsitesMetric={onNavigateToWebsites}
        onPressShortsMetric={onNavigateToShortFeeds}
        onPressSavedMetric={onNavigateToInsights}
        onPressQuickFocus={onOpenQuickFocus}
        onPressActiveSchedule={onNavigateToSchedules}
      />

      <View style={styles.ctaRow}>
        <Pressable
          style={({ pressed }) => [styles.primaryCtaBtn, pressed && styles.pressed]}
          onPress={onOpenQuickFocus}
        >
          <Ionicons
            name={quickFocus.active ? 'flame' : 'shield-checkmark'}
            size={18}
            color="#FFFFFF"
          />
          <Text style={styles.primaryCtaText} numberOfLines={1}>
            {quickFocus.active ? 'Sesi Fokus Aktif' : 'Sesi Fokus Instan'}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.pauseCtaBtn,
            isShieldPaused && styles.pauseCtaBtnActive,
            pressed && styles.pressed,
          ]}
          onPress={onToggleMaster}
          accessibilityRole="button"
          accessibilityLabel={isShieldPaused ? 'Aktifkan kembali perisai' : 'Buka Pause'}
        >
          <Ionicons
            name={isShieldPaused ? 'play' : 'pause-outline'}
            size={17}
            color={isShieldPaused ? colors.warning : colors.text}
          />
          <Text
            style={[
              styles.pauseCtaText,
              isShieldPaused && { color: colors.warning },
            ]}
            numberOfLines={1}
          >
            {isShieldPaused ? 'Aktifkan' : 'Pause'}
          </Text>
        </Pressable>
      </View>

      {/* Section Group Label */}
      <Text style={styles.groupOverline}>PERISAI & ATURAN</Text>

      {/* Collapsible Short-Feed & App Surface Shields */}
      <SectionAccordionHeader
        icon="flash-off-outline"
        title="Perisai Short Feeds"
        badgeText={`${activeShortCount}/${shortFeedPlatforms.length}`}
        expanded={sectionsExpanded.shorts}
        onToggle={() => toggleSection('shorts')}
        onManage={onNavigateToShortFeeds}
        colors={colors}
        styles={styles}
      />

      {sectionsExpanded.shorts ? (
        <ShortFeedShieldList
          platforms={shortFeedPlatforms}
          shortFeedRules={shortFeedRules}
          instagramFeatures={instagramFeatures}
          facebookFeatures={facebookFeatures}
          tiktokFeatures={tiktokFeatures}
          todayLog={todayLog}
          onToggleShortFeed={onToggleShortFeed}
          onChangeShortFeedMode={onChangeShortFeedMode}
          onChangeShortFeedAllowance={onChangeShortFeedAllowance}
          onToggleInstagramFeature={onToggleInstagramFeature}
          onToggleFacebookFeature={onToggleFacebookFeature}
          onToggleTikTokFeature={onToggleTikTokFeature}
        />
      ) : null}

      {/* Shared Quota Groups */}
      {groups.length > 0 ? (
        <>
          <SectionAccordionHeader
            icon="layers-outline"
            title="Grup Kuota Gabungan"
            badgeText={`${activeGroupCount}/${groups.length}`}
            expanded={sectionsExpanded.groups}
            onToggle={() => toggleSection('groups')}
            onManage={onNavigateToAllRules}
            colors={colors}
            styles={styles}
          />

          {sectionsExpanded.groups ? (
            <View style={styles.list}>
              {sortedGroups.map((grp) => (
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
          ) : null}
        </>
      ) : null}

      {/* Focus Schedules */}
      {schedules.length > 0 ? (
        <>
          <SectionAccordionHeader
            icon="calendar-outline"
            title="Jadwal Fokus"
            badgeText={
              liveScheduleCount > 0
                ? `${liveScheduleCount} live • ${activeScheduleCount}/${schedules.length}`
                : `${activeScheduleCount}/${schedules.length}`
            }
            expanded={sectionsExpanded.schedules}
            onToggle={() => toggleSection('schedules')}
            onManage={onNavigateToSchedules}
            colors={colors}
            styles={styles}
          />

          {sectionsExpanded.schedules ? (
            <View style={styles.list}>
              {sortedSchedules.map((sched) => {
                const daysText =
                  sched.daysOfWeek.length === 7
                    ? 'Setiap Hari'
                    : sched.daysOfWeek.map((d) => DAY_SHORT_LABELS[d]).join(', ');
                const activeNow = isScheduleActiveNow(sched);
                const scopeNote =
                  sched.targetPackages.length > 0
                    ? `${sched.targetPackages.length} aplikasi`
                    : sched.targetWebsites && sched.targetWebsites.length > 0
                      ? `${sched.targetWebsites.length} website`
                      : sched.blockShortFeeds
                        ? 'Short Feeds'
                        : 'Semua berbatas';

                return (
                  <Pressable
                    key={sched.id}
                    style={({ pressed }) => [
                      styles.scheduleCard,
                      !sched.isActive && styles.scheduleCardMuted,
                      activeNow && styles.scheduleCardLive,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => onEditSchedule(sched)}
                  >
                    <View style={styles.scheduleTopRow}>
                      <View style={styles.scheduleLeft}>
                        <View style={styles.scheduleBadge}>
                          <Ionicons
                            name={
                              (sched.iconName as keyof typeof Ionicons.glyphMap) ||
                              'time-outline'
                            }
                            size={17}
                            color={colors.primary}
                          />
                        </View>
                        <View style={styles.scheduleTextCol}>
                          <View style={styles.scheduleTitleRow}>
                            <Text style={styles.scheduleTitle} numberOfLines={1}>
                              {sched.title}
                            </Text>
                            {activeNow ? (
                              <View style={styles.liveScheduleBadge}>
                                <Text style={styles.liveScheduleText}>Aktif</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.scheduleTime} numberOfLines={1}>
                            {formatMinuteOfDay(sched.startMinuteOfDay)}–
                            {formatMinuteOfDay(sched.endMinuteOfDay)} • {daysText} • {scopeNote}
                          </Text>
                        </View>
                      </View>

                      <Pressable
                        style={[
                          styles.togglePill,
                          sched.isActive ? styles.togglePillOn : styles.togglePillOff,
                        ]}
                        onPress={(e) => {
                          e.stopPropagation();
                          onToggleSchedule(sched);
                        }}
                        hitSlop={8}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: sched.isActive }}
                        accessibilityLabel={`${sched.isActive ? 'Nonaktifkan' : 'Aktifkan'} jadwal ${sched.title}`}
                      >
                        <View
                          style={[
                            styles.toggleKnob,
                            sched.isActive ? styles.toggleKnobOn : styles.toggleKnobOff,
                          ]}
                        />
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </>
      ) : null}

      {/* Monitored App Time Limits */}
      <SectionAccordionHeader
        icon="timer-outline"
        title="Batas Waktu Aplikasi"
        badgeText={appRules.length > 0 ? `${activeAppRuleCount}/${appRules.length}` : undefined}
        expanded={sectionsExpanded.apps}
        onToggle={() => toggleSection('apps')}
        onManage={onNavigateToAllRules}
        colors={colors}
        styles={styles}
      />

      {sectionsExpanded.apps ? (
        appRules.length === 0 ? (
          <Pressable
            style={({ pressed }) => [styles.compactEmptyRow, pressed && styles.pressed]}
            onPress={onOpenAddRule}
          >
            <Text style={styles.compactEmptyText}>Belum ada batas aplikasi aktif</Text>
            <Text style={styles.linkText}>+ Tambah</Text>
          </Pressable>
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
                    ((s.blockAllApps ?? (s.targetPackages.length === 0 && !(s.targetWebsites && s.targetWebsites.length > 0))) &&
                      rule.isActive)),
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
        )
      ) : null}

      {/* Bottom Quick Shortcuts: Side-by-Side Minimalist Bar */}
      <View style={styles.bottomShortcuts}>
        <Pressable
          style={({ pressed }) => [styles.websiteShortcutBtn, pressed && styles.pressed]}
          onPress={onOpenAddRule}
          accessibilityRole="button"
          accessibilityLabel="Tambah blokir aplikasi baru"
        >
          <Ionicons name="apps-outline" size={15} color={colors.primary} />
          <Text style={styles.websiteShortcutText} numberOfLines={1}>
            + Blokir Aplikasi
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.websiteShortcutBtn, pressed && styles.pressed]}
          onPress={onOpenAddWebsite}
          accessibilityRole="button"
          accessibilityLabel="Tambah blokir website baru"
        >
          <Ionicons name="globe-outline" size={15} color={colors.primary} />
          <Text style={styles.websiteShortcutText} numberOfLines={1}>
            + Blokir Website
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: 16,
      paddingBottom: 28,
      gap: 11,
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
    ctaRow: {
      flexDirection: 'row',
      gap: 9,
    },
    primaryCtaBtn: {
      flex: 1,
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },
    primaryCtaText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    pauseCtaBtn: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 12,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    pauseCtaBtnActive: {
      backgroundColor: colors.warningBg,
      borderColor: colors.warning,
    },
    pauseCtaText: {
      color: colors.text,
      fontSize: 13.5,
      fontWeight: '700',
    },
    bottomShortcuts: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 2,
    },
    websiteShortcutBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primaryLight,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 10,
      paddingVertical: 11,
      gap: 6,
    },
    websiteShortcutText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.primary,
    },
    pressed: {
      opacity: 0.78,
    },
    groupOverline: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.6,
      color: colors.textMuted,
      paddingHorizontal: 2,
      marginTop: 4,
    },
    sectionHeaderCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 11,
    },
    sectionHeaderCardExpanded: {
      borderColor: colors.primary,
    },
    sectionHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionTitleGroup: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sectionTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    countBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
    },
    countBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    linkText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.primary,
    },
    list: {
      gap: 8,
    },
    compactEmptyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    compactEmptyText: {
      fontSize: 12.5,
      color: colors.textMuted,
    },
    scheduleCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
    },
    scheduleCardMuted: {
      opacity: 0.68,
    },
    scheduleCardLive: {
      borderColor: colors.shield,
    },
    scheduleTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    scheduleLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    scheduleBadge: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scheduleTextCol: {
      flex: 1,
      gap: 2,
    },
    scheduleTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    scheduleTitle: {
      flexShrink: 1,
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    liveScheduleBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.shieldBg,
    },
    liveScheduleText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.shield,
    },
    scheduleTime: {
      fontSize: 11.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    togglePill: {
      width: 44,
      height: 25,
      borderRadius: 999,
      padding: 3,
      justifyContent: 'center',
    },
    togglePillOn: {
      backgroundColor: colors.primary,
      alignItems: 'flex-end',
    },
    togglePillOff: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'flex-start',
    },
    toggleKnob: {
      width: 19,
      height: 19,
      borderRadius: 10,
    },
    toggleKnobOn: {
      backgroundColor: '#FFFFFF',
    },
    toggleKnobOff: {
      backgroundColor: colors.textMuted,
    },
  });
