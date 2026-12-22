import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentRef, useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppBadgeIcon } from '../components/AppBadgeIcon';
import { AdultBanBadge } from '../components/AdultBanBadge';
import { AppLimitCard } from '../components/AppLimitCard';
import { GroupLimitCard } from '../components/GroupLimitCard';
import { ShortFeedShieldList } from '../components/ShortFeedShieldList';
import { DAY_SHORT_LABELS, ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  AppLimitGroup,
  AppLimitRule,
  DailyFocusLog,
  FacebookFeatureShields,
  FocusSchedule,
  InstalledAppInfo,
  InstagramFeatureShields,
  RulesSectionTab,
  ShortFeedMode,
  ShortFeedPlatformId,
  ShortFeedRule,
  TikTokFeatureShields,
  WebsiteRule,
} from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatMinuteOfDay, isScheduleActiveNow } from '../utils/timeFormat';

interface RulesScreenProps {
  sectionTab: RulesSectionTab;
  appRules: AppLimitRule[];
  groups: AppLimitGroup[];
  installedApps: InstalledAppInfo[];
  shortFeedPlatforms: ShortFeedPlatformMeta[];
  shortFeedRules: ShortFeedRule[];
  instagramFeatures: InstagramFeatureShields;
  facebookFeatures: FacebookFeatureShields;
  tiktokFeatures: TikTokFeatureShields;
  websiteRules: WebsiteRule[];
  adultContentBlockEnabled: boolean;
  schedules: FocusSchedule[];
  todayLog: DailyFocusLog;
  scrollToTopSignal: number;
  onChangeSectionTab: (next: RulesSectionTab) => void;
  onOpenAddRule: () => void;
  onEditAppRule: (rule: AppLimitRule) => void;
  onToggleAppRule: (rule: AppLimitRule) => void;
  onOpenAddGroup: () => void;
  onEditGroup: (group: AppLimitGroup) => void;
  onToggleGroup: (group: AppLimitGroup) => void;
  onToggleShortFeed: (platformId: ShortFeedPlatformId) => void;
  onToggleInstagramFeature: (key: keyof InstagramFeatureShields) => void;
  onToggleFacebookFeature: (key: keyof FacebookFeatureShields) => void;
  onToggleTikTokFeature: (key: keyof TikTokFeatureShields) => void;
  onChangeShortFeedMode: (platformId: ShortFeedPlatformId, mode: ShortFeedMode) => void;
  onChangeShortFeedAllowance: (platformId: ShortFeedPlatformId, minutes: number) => void;
  onOpenAddWebsite: () => void;
  onToggleAdultContentBlock: () => void;
  onEditWebsite: (rule: WebsiteRule) => void;
  onToggleWebsite: (rule: WebsiteRule) => void;
  onOpenAddSchedule: () => void;
  onEditSchedule: (schedule: FocusSchedule) => void;
  onToggleSchedule: (schedule: FocusSchedule) => void;
}

const SECTION_TABS: {
  key: RulesSectionTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'apps', label: 'Aplikasi', icon: 'timer-outline' },
  { key: 'shorts', label: 'Shorts', icon: 'flash-off-outline' },
  { key: 'websites', label: 'Website', icon: 'globe-outline' },
  { key: 'schedules', label: 'Jadwal', icon: 'calendar-outline' },
];

export function RulesScreen({
  sectionTab,
  appRules,
  groups,
  installedApps,
  shortFeedPlatforms,
  shortFeedRules,
  instagramFeatures,
  facebookFeatures,
  tiktokFeatures,
  websiteRules,
  adultContentBlockEnabled,
  schedules,
  todayLog,
  scrollToTopSignal,
  onChangeSectionTab,
  onOpenAddRule,
  onEditAppRule,
  onToggleAppRule,
  onOpenAddGroup,
  onEditGroup,
  onToggleGroup,
  onToggleShortFeed,
  onToggleInstagramFeature,
  onToggleFacebookFeature,
  onToggleTikTokFeature,
  onChangeShortFeedMode,
  onChangeShortFeedAllowance,
  onOpenAddWebsite,
  onToggleAdultContentBlock,
  onEditWebsite,
  onToggleWebsite,
  onOpenAddSchedule,
  onEditSchedule,
  onToggleSchedule,
}: RulesScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!scrollToTopSignal) return;
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }, [scrollToTopSignal]);

  const installedMap = useMemo(
    () => new Map(installedApps.map((a) => [a.packageName, a])),
    [installedApps],
  );

  return (
    <ScrollView
      ref={scrollViewRef}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.segmentedBar}>
        {SECTION_TABS.map((tab) => {
          const active = sectionTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => {
                triggerSubtleFeedback(8);
                onChangeSectionTab(tab.key);
              }}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={active ? colors.primary : colors.textMuted}
              />
              <Text
                style={[styles.segmentText, active && styles.segmentTextActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {sectionTab === 'apps' ? (
        <>
          <View style={styles.appsActionRow}>
            <Pressable
              style={({ pressed }) => [styles.actionTile, pressed && styles.cardPressed]}
              onPress={onOpenAddRule}
            >
              <Ionicons name="timer-outline" size={16} color={colors.primary} />
              <Text style={styles.actionTileTitle} numberOfLines={1}>
                + Batas Satuan
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.actionTile, pressed && styles.cardPressed]}
              onPress={onOpenAddGroup}
            >
              <Ionicons name="layers-outline" size={16} color={colors.primary} />
              <Text style={styles.actionTileTitle} numberOfLines={1}>
                + Grup Kuota
              </Text>
            </Pressable>
          </View>

          {groups.length > 0 ? (
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>Grup Kuota Gabungan</Text>
              <View style={styles.list}>
                {groups.map((grp) => (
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
            </View>
          ) : null}

          <View style={styles.subSection}>
            <Text style={styles.subSectionTitle}>Batas Aplikasi Satuan</Text>
            <View style={styles.list}>
              {appRules.map((rule) => {
                const memberGroupNames = groups
                  .filter((g) => g.isActive && g.packageNames.includes(rule.packageName))
                  .map((g) => g.name);
                const scheduleNames = schedules
                  .filter((s) => s.isActive && s.targetPackages.includes(rule.packageName))
                  .map((s) => s.title);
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
          </View>
        </>
      ) : null}

      {sectionTab === 'shorts' ? (
        <>
          <View style={styles.infoCard}>
            <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
            <Text style={styles.infoCardText}>
              Perisai selektif memotong *feed* video pendek tanpa harus menghapus aplikasi yang masih kamu pakai untuk chat, kuliah, atau kerja.
            </Text>
          </View>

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
        </>
      ) : null}

      {sectionTab === 'websites' ? (
        <>
          <Pressable
            style={({ pressed }) => [styles.compactAddBtn, pressed && styles.cardPressed]}
            onPress={onOpenAddWebsite}
          >
            <Ionicons name="globe-outline" size={16} color={colors.primary} />
            <Text style={styles.actionTileTitle}>+ Tambah Website Diblokir</Text>
          </Pressable>

          {/* Offline Adult / NSFW Website Shield */}
          <Pressable
            style={({ pressed }) => [
              styles.compactSiteCard,
              adultContentBlockEnabled && styles.nsfwCardActive,
              pressed && styles.cardPressed,
            ]}
            onPress={onToggleAdultContentBlock}
            accessibilityRole="switch"
            accessibilityState={{ checked: adultContentBlockEnabled }}
            accessibilityLabel="Blokir konten dewasa NSFW"
          >
            <View style={styles.compactSiteLeft}>
              <View
                style={[
                  styles.compactSiteBadge,
                  adultContentBlockEnabled && styles.compactSiteBadgeActive,
                ]}
              >
                <AdultBanBadge
                  active={adultContentBlockEnabled}
                  small
                  inactiveHaloColor={colors.surfaceElevated}
                />
              </View>
              <View style={styles.compactSiteTextCol}>
                <View style={styles.compactSiteTitleRow}>
                  <Text style={styles.compactSiteTitle}>Blokir Konten Dewasa (NSFW)</Text>
                  {(todayLog.featureBlockedById?.adult_content ?? 0) > 0 ? (
                    <View style={styles.featureCountPill}>
                      <Text style={styles.featureCountText}>
                        {todayLog.featureBlockedById?.adult_content}×
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.nsfwSub}>
                  Filter domain & kata kunci dewasa lokal di browser (100% offline)
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.togglePill,
                adultContentBlockEnabled ? styles.togglePillOn : styles.togglePillOff,
              ]}
            >
              <View
                style={[
                  styles.toggleKnob,
                  adultContentBlockEnabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                ]}
              />
            </View>
          </Pressable>

          {websiteRules.length > 0 ? (
            <View style={styles.websiteListHeader}>
              <Text style={styles.subSectionTitle}>
                Website Diblokir ({websiteRules.filter((w) => w.isActive).length}/{websiteRules.length})
              </Text>
              <Text style={styles.websiteEngineNote}>Address Bar • Tanpa VPN</Text>
            </View>
          ) : null}

          {websiteRules.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="globe-outline" size={24} color={colors.primary} />
              <Text style={styles.addTitle}>Belum ada website diblokir</Text>
              <Text style={styles.addSub}>
                Tambahkan situs di atas untuk memblokir lewat Address Bar browser (tanpa VPN).
              </Text>
            </View>
          ) : (
            <View style={styles.compactList}>
              {websiteRules.map((rule) => {
                const blockedCount = todayLog.websiteBlockedByPattern?.[rule.pattern] ?? 0;
                const effectiveMatch =
                  rule.matchType ?? (rule.pattern.includes('/') ? 'starting' : 'domain');
                const matchLabel =
                  effectiveMatch === 'exact'
                    ? 'Exact'
                    : effectiveMatch === 'starting'
                      ? 'Starting'
                      : 'Domain';
                return (
                  <Pressable
                    key={rule.id}
                    style={({ pressed }) => [
                      styles.compactSiteCard,
                      !rule.isActive && styles.cardMuted,
                      pressed && styles.cardPressed,
                    ]}
                    onPress={() => onEditWebsite(rule)}
                  >
                    <View style={styles.compactSiteLeft}>
                      <View style={styles.compactSiteBadge}>
                        <Ionicons
                          name="globe-outline"
                          size={16}
                          color={rule.isActive ? colors.primary : colors.textMuted}
                        />
                      </View>
                      <View style={styles.compactSiteTextCol}>
                        <View style={styles.compactSiteTitleRow}>
                          <Text style={styles.compactSiteTitle} numberOfLines={1}>
                            {rule.pattern}
                          </Text>
                          <View style={styles.siteModePill}>
                            <Text style={styles.siteModePillText}>{matchLabel}</Text>
                          </View>
                          {blockedCount > 0 ? (
                            <View style={styles.featureCountPill}>
                              <Text style={styles.featureCountText}>{blockedCount}×</Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                    </View>

                    <Pressable
                      style={[
                        styles.togglePill,
                        rule.isActive ? styles.togglePillOn : styles.togglePillOff,
                      ]}
                      onPress={(e) => {
                        e.stopPropagation();
                        onToggleWebsite(rule);
                      }}
                      hitSlop={8}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: rule.isActive }}
                    >
                      <View
                        style={[
                          styles.toggleKnob,
                          rule.isActive ? styles.toggleKnobOn : styles.toggleKnobOff,
                        ]}
                      />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      ) : null}

      {sectionTab === 'schedules' ? (
        <>
          <Pressable style={styles.addPrimaryCard} onPress={onOpenAddSchedule}>
            <View style={styles.addPrimaryLeft}>
              <View style={styles.addIconBadge}>
                <Ionicons name="add" size={20} color={colors.primary} />
              </View>
              <View style={styles.addTextCol}>
                <Text style={styles.addTitle}>Buat Jadwal Fokus Rutin</Text>
                <Text style={styles.addSub}>
                  Kunci otomatis pada jam kerja, kuliah, atau sebelum tidur
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>

          <View style={styles.list}>
            {schedules.map((sched) => {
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
                    !sched.isActive && styles.cardMuted,
                    activeNow && styles.scheduleCardLive,
                    pressed && styles.cardPressed,
                  ]}
                  onPress={() => onEditSchedule(sched)}
                >
                  <View style={styles.groupHeader}>
                    <View style={styles.groupLeft}>
                      <View style={styles.groupBadge}>
                        <Ionicons
                          name={
                            (sched.iconName as keyof typeof Ionicons.glyphMap) ||
                            'time-outline'
                          }
                          size={19}
                          color={colors.primary}
                        />
                      </View>
                      <View style={styles.addTextCol}>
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
                            : sched.blockAllApps || !(sched.targetWebsites && sched.targetWebsites.length > 0)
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
        </>
      ) : null}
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
    segmentedBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      gap: 4,
    },
    segmentBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingVertical: 9,
      paddingHorizontal: 4,
      borderRadius: 9,
    },
    segmentBtnActive: {
      backgroundColor: colors.primaryLight,
    },
    segmentText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    segmentTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    addPrimaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.primary,
      padding: 13,
      gap: 10,
    },
    addPrimaryLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    addIconBadge: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addTextCol: {
      flex: 1,
      gap: 2,
    },
    addTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    addSub: {
      fontSize: 11.5,
      color: colors.textMuted,
    },
    appsActionRow: {
      flexDirection: 'row',
      gap: 8,
    },
    actionTile: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 10,
      paddingVertical: 10,
      gap: 6,
    },
    actionTileTitle: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.primary,
    },
    compactAddBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 7,
    },
    websiteListHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    websiteEngineNote: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '600',
    },
    compactList: {
      gap: 8,
    },
    compactSiteCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 10,
    },
    compactSiteLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    compactSiteBadge: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    compactSiteBadgeActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    compactSiteTextCol: {
      flex: 1,
    },
    compactSiteTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    nsfwCardActive: {
      borderColor: colors.primary,
    },
    nsfwSub: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 1,
    },
    compactSiteTitle: {
      flexShrink: 1,
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    siteModePill: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    siteModePillText: {
      fontSize: 10,
      fontWeight: '600',
      color: colors.textMuted,
    },
    subSection: {
      gap: 10,
    },
    subSectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    groupCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
    },
    groupCardActive: {
      borderColor: colors.primary,
    },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    groupLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    groupBadge: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    groupTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    groupSub: {
      fontSize: 11.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    infoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.primaryLight,
      borderRadius: 13,
      padding: 13,
    },
    infoCardText: {
      flex: 1,
      fontSize: 12,
      lineHeight: 17,
      color: colors.text,
      fontWeight: '500',
    },
    list: {
      gap: 10,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      alignItems: 'center',
      gap: 6,
    },
    scheduleCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    scheduleCardLive: {
      borderColor: colors.shield,
    },
    cardMuted: {
      opacity: 0.68,
    },
    cardPressed: {
      borderColor: colors.primary,
      opacity: 0.85,
    },
    scheduleTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    scheduleTitle: {
      flexShrink: 1,
      fontSize: 14.5,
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
    featureCountPill: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    featureCountText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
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
