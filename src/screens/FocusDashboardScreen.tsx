import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadgeIcon } from '../components/AppBadgeIcon';
import { AppLimitCard } from '../components/AppLimitCard';
import { FocusBudgetDial } from '../components/FocusBudgetDial';
import { GroupLimitCard } from '../components/GroupLimitCard';
import { ShortFeedShieldList } from '../components/ShortFeedShieldList';
import { DAY_SHORT_LABELS, ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { StrictnessLevel } from '../services/commitmentLock';
import {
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
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatMinuteOfDay, isScheduleActiveNow } from '../utils/timeFormat';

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
      style={({ pressed }) => [styles.sectionHeaderCard, pressed && styles.pressed]}
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={`Buka atau tutup bagian ${title}`}
    >
      <View style={styles.sectionTitleGroup}>
        <Ionicons name={icon} size={18} color={colors.primary} />
        <Text style={styles.sectionTitle}>{title}</Text>
        {badgeText ? (
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{badgeText}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.sectionHeaderRight}>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            onManage();
          }}
          hitSlop={8}
        >
          <Text style={styles.linkText}>Kelola</Text>
        </Pressable>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={17}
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
  onNavigateToSchedules: () => void;
  onNavigateToAllRules: () => void;
  onNavigateToInsights: () => void;
}

export function FocusDashboardScreen({
  masterEnabled,
  isShieldPaused,
  pauseRemainingMs,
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
  const installedMap = useMemo(
    () => new Map(installedApps.map((a) => [a.packageName, a])),
    [installedApps],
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
          accessibilityLabel={isShieldPaused ? 'Aktifkan kembali perisai' : 'Buka Mode Pause'}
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
            {isShieldPaused ? 'Aktifkan' : 'Mode Pause'}
          </Text>
        </Pressable>
      </View>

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
                const previewApps = sched.targetPackages
                  .slice(0, 5)
                  .map((pkg) => installedMap.get(pkg))
                  .filter((a): a is InstalledAppInfo => Boolean(a));
                const extraAppCount = Math.max(0, sched.targetPackages.length - previewApps.length);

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
                            size={18}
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
                                <Text style={styles.liveScheduleText}>Aktif Sekarang</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.scheduleTime}>
                            {formatMinuteOfDay(sched.startMinuteOfDay)} –{' '}
                            {formatMinuteOfDay(sched.endMinuteOfDay)}  •  {daysText}
                          </Text>
                          <Text style={styles.scheduleTag}>
                            {sched.targetPackages.length > 0
                              ? `Blokir Mutlak • ${sched.targetPackages.length} aplikasi`
                              : sched.blockAllApps ||
                                  !(sched.targetWebsites && sched.targetWebsites.length > 0)
                                ? 'Semua aplikasi berbatas'
                                : 'Khusus jadwal target'}
                            {sched.targetWebsites && sched.targetWebsites.length > 0
                              ? ` • ${sched.targetWebsites.length} website`
                              : ''}
                            {sched.blockShortFeeds ? ' • Short Feeds' : ''}
                          </Text>
                          {previewApps.length > 0 ? (
                            <View style={styles.schedIconsRow}>
                              {previewApps.map((app) => (
                                <AppBadgeIcon
                                  key={app.packageName}
                                  iconName={app.iconName}
                                  color={app.color}
                                  iconUri={app.iconUri}
                                  size={22}
                                  iconSize={12}
                                  borderRadius={6}
                                />
                              ))}
                              {extraAppCount > 0 ? (
                                <Text style={styles.schedMoreText}>+{extraAppCount}</Text>
                              ) : null}
                            </View>
                          ) : null}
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

      {/* Bottom Quick Shortcuts: + Blokir Aplikasi & + Blokir Website */}
      <View style={styles.bottomShortcuts}>
        <Pressable
          style={({ pressed }) => [styles.websiteShortcutBtn, pressed && styles.pressed]}
          onPress={onOpenAddRule}
          accessibilityRole="button"
          accessibilityLabel="Tambah blokir aplikasi baru"
        >
          <Ionicons name="apps-outline" size={16} color={colors.primary} />
          <Text style={styles.websiteShortcutText}>+ Blokir Aplikasi</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.websiteShortcutBtn, pressed && styles.pressed]}
          onPress={onOpenAddWebsite}
          accessibilityRole="button"
          accessibilityLabel="Tambah blokir website baru"
        >
          <Ionicons name="globe-outline" size={16} color={colors.primary} />
          <Text style={styles.websiteShortcutText}>+ Blokir Website</Text>
        </Pressable>
      </View>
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
      gap: 8,
    },
    websiteShortcutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primaryLight,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 14,
      paddingVertical: 11,
      gap: 7,
    },
    websiteShortcutText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.primary,
    },
    pressed: {
      opacity: 0.8,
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
      marginTop: 2,
    },
    sectionHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    sectionTitleGroup: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    sectionTitle: {
      fontSize: 14.5,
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
      fontSize: 12,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    scheduleTag: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.primary,
      marginTop: 2,
    },
    schedIconsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 5,
    },
    schedMoreText: {
      fontSize: 11,
      fontWeight: '700',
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
