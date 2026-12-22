import Ionicons from '@expo/vector-icons/Ionicons';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView as RNScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  GestureHandlerRootView,
  ScrollView as RNGHScrollView,
} from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppLockScreen } from './src/components/AppLockScreen';
import { CommitmentGateModal } from './src/components/CommitmentGateModal';
import { GroupBuilderModal } from './src/components/GroupBuilderModal';
import { PauseShieldModal } from './src/components/PauseShieldModal';
import { PermissionSetupSheet } from './src/components/PermissionSetupSheet';
import { QuickFocusModal } from './src/components/QuickFocusModal';
import { RuleBuilderModal } from './src/components/RuleBuilderModal';
import { ScheduleFormModal } from './src/components/ScheduleFormModal';
import { SettingsModal } from './src/components/SettingsModal';
import { WebsiteRuleModal } from './src/components/WebsiteRuleModal';
import { DEFAULT_NOTIFICATION_SETTINGS, SHORT_FEED_PLATFORMS } from './src/constants/defaults';
import { ThemeColors } from './src/constants/theme';
import { DialogProvider, useDialog } from './src/context/DialogContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { useBlockerData } from './src/hooks/useBlockerData';
import { useEngineHealth } from './src/hooks/useEngineHealth';
import { disableNativeDeviceAdmin } from './modules/blocker-engine';
import { FocusDashboardScreen } from './src/screens/FocusDashboardScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { RulesScreen } from './src/screens/RulesScreen';
import {
  BiometricSupportInfo,
  cancelBiometricAuthentication,
  clearStoredPin,
  CommitmentLockSettings,
  DEFAULT_COMMITMENT_LOCK_SETTINGS,
  getBiometricSupport,
  loadCommitmentLockSettings,
  saveCommitmentLockSettings,
  saveStoredPin,
  StrictnessLevel,
} from './src/services/commitmentLock';
import {
  ACTION_START_FOCUS,
  addQuickActionListener,
  consumePendingQuickAction,
  dismissOngoingFocusNotification,
  ensureNotificationPermission,
  initializeNotifications,
  showOngoingFocusNotification,
  StatusNotificationPreviewInfo,
  syncDailyRecapNotification,
} from './src/services/notifications';
import {
  loadNotificationSettings,
  saveNotificationSettings,
} from './src/services/storage';
import {
  AppLimitGroup,
  AppLimitRule,
  BlockerNotificationSettings,
  FacebookFeatureShields,
  FocusSchedule,
  InstagramFeatureShields,
  NewAppLimitRuleInput,
  NewFocusScheduleInput,
  NewWebsiteRuleInput,
  RulesSectionTab,
  ShortFeedMode,
  ShortFeedPlatformId,
  TikTokFeatureShields,
  WebsiteRule,
} from './src/types/blocker';
import { triggerSubtleFeedback, triggerSuccessFeedback } from './src/utils/haptics';

type TabKey = 'focus' | 'rules' | 'insights';

const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'focus', label: 'Fokus', icon: 'shield-checkmark-outline' },
  { key: 'rules', label: 'Aturan', icon: 'options-outline' },
  { key: 'insights', label: 'Statistik', icon: 'bar-chart-outline' },
];

const AnimatedPagerScrollView = Animated.createAnimatedComponent(RNGHScrollView);

interface PendingGuardedAction {
  label: string;
  run: () => void;
}

function AppShell() {
  const { activeTheme, isDark, colors } = useTheme();
  const { showToast, confirmAction } = useDialog();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [activeTab, setActiveTab] = useState<TabKey>('focus');
  const [rulesSectionTab, setRulesSectionTab] = useState<RulesSectionTab>('apps');
  const [scrollTopSignals, setScrollTopSignals] = useState<Record<TabKey, number>>({
    focus: 0,
    rules: 0,
    insights: 0,
  });

  const [quickFocusModalVisible, setQuickFocusModalVisible] = useState(false);
  const [pauseModalVisible, setPauseModalVisible] = useState(false);
  const [ruleBuilderVisible, setRuleBuilderVisible] = useState(false);
  const [editingRule, setEditingRule] = useState<AppLimitRule | null>(null);
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<FocusSchedule | null>(null);
  const [websiteModalVisible, setWebsiteModalVisible] = useState(false);
  const [editingWebsite, setEditingWebsite] = useState<WebsiteRule | null>(null);
  const [groupModalVisible, setGroupModalVisible] = useState(false);
  const [editingGroup, setEditingGroup] = useState<AppLimitGroup | null>(null);
  const [permissionsVisible, setPermissionsVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [guardedAction, setGuardedAction] = useState<PendingGuardedAction | null>(null);

  const [commitmentSettings, setCommitmentSettings] = useState<CommitmentLockSettings>(
    DEFAULT_COMMITMENT_LOCK_SETTINGS,
  );
  const [hasPin, setHasPin] = useState(false);
  const [biometricSupport, setBiometricSupport] = useState<BiometricSupportInfo>({
    available: false,
    label: 'Biometrik',
    icon: 'finger-print-outline',
  });
  const [lockLoaded, setLockLoaded] = useState(false);
  const [isLocked, setIsLocked] = useState(true);
  const suppressNextBackgroundLockRef = useRef(false);
  const pendingEnableUninstallRef = useRef(false);

  const [notificationSettings, setNotificationSettings] =
    useState<BlockerNotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [notifLoaded, setNotifLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadCommitmentLockSettings(),
      getBiometricSupport(),
      loadNotificationSettings(),
    ]).then(([loadedLock, bio, loadedNotif]) => {
      if (!mounted) return;
      setCommitmentSettings(loadedLock.settings);
      setHasPin(loadedLock.hasPin);
      setIsLocked(loadedLock.settings.appLockEnabled);
      setBiometricSupport(bio);
      setNotificationSettings(loadedNotif);
      setLockLoaded(true);
      setNotifLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const appLockEnabledRef = useRef(commitmentSettings.appLockEnabled);
  appLockEnabledRef.current = commitmentSettings.appLockEnabled;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' && appLockEnabledRef.current) {
        if (!suppressNextBackgroundLockRef.current) {
          void cancelBiometricAuthentication();
          setIsLocked(true);
        }
      } else if (nextState === 'active') {
        suppressNextBackgroundLockRef.current = false;
        void getBiometricSupport().then(setBiometricSupport);
      }
    });
    return () => sub.remove();
  }, []);

  const engineHealth = useEngineHealth();

  const {
    loading,
    todayIso,
    state,
    visibleAppRules,
    visibleShortFeedPlatforms,
    todayLog,
    installedApps,
    allKnownApps,
    refreshingApps,
    refreshInstalledApps,
    quickFocus,
    quickFocusRemainingMs,
    isShieldPaused,
    pauseRemainingMs,
    totalBudgetMinutes,
    usedMinutesToday,
    remainingBudgetMinutes,
    shortsBlockedToday,
    savedMinutesToday,
    streakDays,
    pauseShield,
    resumeShield,
    upsertAppRule,
    toggleAppRule,
    deleteAppRule,
    restoreAppRule,
    updateShortFeedRule,
    setAppCategoryOverride,
    toggleInstagramFeature,
    toggleFacebookFeature,
    toggleTikTokFeature,
    toggleAdultContentBlock,
    upsertWebsiteRule,
    toggleWebsiteRule,
    deleteWebsiteRule,
    upsertSchedule,
    syncAppSchedules,
    toggleSchedule,
    deleteSchedule,
    upsertGroup,
    toggleGroup,
    deleteGroup,
    startQuickFocus,
    stopQuickFocus,
  } = useBlockerData({
    activeTheme,
    accentColor: colors.primary,
    strictnessLevel: commitmentSettings.strictnessLevel,
    uninstallProtectionEnabled: commitmentSettings.uninstallProtectionEnabled,
    notificationSettings,
  });

  // Commitment guard helper for weakening/pausing active protections
  const requestCommitmentAuthorization = useCallback(
    (label: string, action: () => void) => {
      if (commitmentSettings.strictnessLevel === 'mindful') {
        action();
        return;
      }
      setGuardedAction({ label, run: action });
    },
    [commitmentSettings.strictnessLevel],
  );

  // Horizontal Pager setup (identical smoothness to WaferDev's Money Manager)
  const { width: windowWidth } = useWindowDimensions();
  const [pagerWidth, setPagerWidth] = useState(windowWidth);
  const [bottomNavWidth, setBottomNavWidth] = useState(0);
  const safePageWidth = Math.max(1, pagerWidth);
  const scrollX = useRef(new Animated.Value(0)).current;
  const pagerScrollRef = useRef<ComponentRef<typeof RNScrollView>>(null);
  const activeTabRef = useRef<TabKey>(activeTab);
  activeTabRef.current = activeTab;

  useEffect(() => {
    if (loading) return;
    const index = TABS.findIndex((t) => t.key === activeTabRef.current);
    if (index >= 0) {
      pagerScrollRef.current?.scrollTo({ x: index * safePageWidth, animated: false });
    }
  }, [safePageWidth, loading]);

  const navigateToTab = useCallback(
    (tab: TabKey, animated = true) => {
      const index = TABS.findIndex((t) => t.key === tab);
      setActiveTab(tab);
      if (index >= 0) {
        pagerScrollRef.current?.scrollTo({ x: index * safePageWidth, animated });
      }
    },
    [safePageWidth],
  );

  const syncActiveTabFromOffset = useCallback(
    (offsetX: number) => {
      const nextIndex = Math.max(
        0,
        Math.min(TABS.length - 1, Math.round(offsetX / safePageWidth)),
      );
      const nextTab = TABS[nextIndex].key;
      setActiveTab((prev) => (prev === nextTab ? prev : nextTab));
    },
    [safePageWidth],
  );

  const handlePagerScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
      }),
    [scrollX],
  );

  const scrollProgress = useMemo(
    () => Animated.divide(scrollX, safePageWidth),
    [scrollX, safePageWidth],
  );

  const getPageAnimatedStyle = (index: number) => ({
    width: safePageWidth,
    opacity: scrollProgress.interpolate({
      inputRange: [index - 1, index, index + 1],
      outputRange: [0.65, 1, 0.65],
      extrapolate: 'clamp',
    }),
    transform: [
      {
        scale: scrollProgress.interpolate({
          inputRange: [index - 1, index, index + 1],
          outputRange: [0.965, 1, 0.965],
          extrapolate: 'clamp',
        }),
      },
    ],
  });

  // Notification Preview & Sync
  const statusPreviewInfo = useMemo(
    (): StatusNotificationPreviewInfo => ({
      remainingBudgetMinutes,
      usedMinutesToday,
      shortsBlockedToday,
      streakDays,
      masterEnabled: !isShieldPaused,
      quickFocusActive: !isShieldPaused && quickFocus.active && quickFocusRemainingMs > 0,
      accentColor: colors.primary,
      template: notificationSettings.statusTemplate,
    }),
    [
      remainingBudgetMinutes,
      usedMinutesToday,
      shortsBlockedToday,
      streakDays,
      state.masterEnabled,
      isShieldPaused,
      quickFocus.active,
      quickFocusRemainingMs,
      colors.primary,
      notificationSettings.statusTemplate,
    ],
  );

  const statusPreviewRef = useRef(statusPreviewInfo);
  statusPreviewRef.current = statusPreviewInfo;

  const updateNotificationSettings = useCallback(
    async (next: BlockerNotificationSettings) => {
      const needsPermission = next.dailyRecapEnabled || next.ongoingStatusEnabled;
      if (needsPermission) {
        const granted = await ensureNotificationPermission();
        if (!granted) return false;
      } else {
        await initializeNotifications();
      }

      setNotificationSettings(next);
      await saveNotificationSettings(next);
      await syncDailyRecapNotification(next, colors.primary);
      if (next.ongoingStatusEnabled) {
        await showOngoingFocusNotification({
          ...statusPreviewRef.current,
          template: next.statusTemplate,
        });
      } else {
        await dismissOngoingFocusNotification();
      }
      return true;
    },
    [colors.primary],
  );

  // Listen to Quick Action taps from Android notification bar
  useEffect(() => {
    if (Platform.OS === 'web' || loading) return;

    const pendingAction = consumePendingQuickAction();
    if (pendingAction === ACTION_START_FOCUS) {
      setQuickFocusModalVisible(true);
    }

    const nativeSub = addQuickActionListener((event) => {
      if (event.action === ACTION_START_FOCUS) {
        setQuickFocusModalVisible(true);
      }
    });

    const notifSub = Notifications.addNotificationResponseReceivedListener((res) => {
      if (
        res.actionIdentifier === ACTION_START_FOCUS ||
        res.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER
      ) {
        setQuickFocusModalVisible(true);
      }
    });

    return () => {
      nativeSub?.remove();
      notifSub.remove();
    };
  }, [loading]);

  useEffect(() => {
    if (Platform.OS === 'web' || !notifLoaded || loading) return;
    if (!notificationSettings.dailyRecapEnabled && !notificationSettings.ongoingStatusEnabled) {
      return;
    }
    void initializeNotifications()
      .then(async () => {
        if (notificationSettings.dailyRecapEnabled) {
          await syncDailyRecapNotification(notificationSettings, colors.primary);
        }
        if (notificationSettings.ongoingStatusEnabled) {
          await showOngoingFocusNotification(statusPreviewInfo);
        }
      })
      .catch(() => {});
  }, [notifLoaded, loading, notificationSettings, colors.primary, statusPreviewInfo]);

  // Handlers with Commitment Guard protection
  const handleToggleMaster = useCallback(() => {
    if (!isShieldPaused) {
      requestCommitmentAuthorization('Mengaktifkan Mode Pause (jeda semua blokiran)', () => {
        setPauseModalVisible(true);
      });
      return;
    }
    resumeShield();
    triggerSuccessFeedback();
    showToast('Perisai Fokus kembali aktif', 'success');
  }, [isShieldPaused, requestCommitmentAuthorization, resumeShield, showToast]);

  const handleSaveAppRule = useCallback(
    (input: NewAppLimitRuleInput, editingId?: string, afterSave?: () => void) => {
      const prevRule = editingId
        ? state.appRules.find((r) => r.id === editingId)
        : state.appRules.find((r) => r.packageName === input.packageName);

      const relaxingAlwaysBlock = Boolean(prevRule?.alwaysBlocked && !input.alwaysBlocked);
      const disablingPrompt = Boolean(prevRule?.promptOnOpen && !input.promptOnOpen);
      const raisingQuota = Boolean(
        prevRule &&
          !prevRule.alwaysBlocked &&
          !input.alwaysBlocked &&
          input.dailyLimitMinutes > prevRule.dailyLimitMinutes,
      );

      // If user is relaxing an active rule (unlocking absolute block, disabling prompt, or raising quota), protect via commitment gate
      if (prevRule && prevRule.isActive && (relaxingAlwaysBlock || disablingPrompt || raisingQuota)) {
        requestCommitmentAuthorization(
          relaxingAlwaysBlock
            ? `Mengubah Blokir Mutlak ${input.appName} menjadi aturan lain`
            : disablingPrompt
              ? `Mematikan Tanya Durasi sebelum masuk ${input.appName}`
              : `Menaikkan kuota ${input.appName} dari ${prevRule.dailyLimitMinutes}m ke ${input.dailyLimitMinutes}m`,
          () => {
            upsertAppRule(input, editingId);
            afterSave?.();
            showToast(`Aturan ${input.appName} diperbarui`, 'info');
          },
        );
        return;
      }

      upsertAppRule(input, editingId);
      afterSave?.();
      triggerSuccessFeedback();
      showToast(
        editingId
          ? `Aturan ${input.appName} diperbarui`
          : input.alwaysBlocked
            ? `Blokir mutlak ${input.appName} diaktifkan`
            : afterSave
              ? `Blokir terjadwal ${input.appName} diaktifkan`
              : `Batas ${input.appName} diaktifkan`,
        'success',
      );
    },
    [state.appRules, requestCommitmentAuthorization, upsertAppRule, showToast],
  );

  const handleToggleAppRule = useCallback(
    (rule: AppLimitRule) => {
      if (rule.isActive) {
        requestCommitmentAuthorization(
          `Menonaktifkan batas waktu ${rule.appName}`,
          () => {
            toggleAppRule(rule.id);
            showToast(`Batas ${rule.appName} dijeda`, 'warning');
          },
        );
        return;
      }
      toggleAppRule(rule.id);
      triggerSuccessFeedback();
      showToast(`Batas ${rule.appName} diaktifkan`, 'success');
    },
    [requestCommitmentAuthorization, toggleAppRule, showToast],
  );

  const handleDeleteAppRule = useCallback(
    (rule: AppLimitRule) => {
      const executeDelete = () => {
        deleteAppRule(rule.id);
        triggerSuccessFeedback();
        showToast(`Aturan ${rule.appName} dihapus`, 'info', {
          label: 'Undo',
          onPress: () => {
            restoreAppRule(rule);
            showToast(`Aturan ${rule.appName} dikembalikan`, 'success');
          },
        });
      };

      if (rule.isActive) {
        requestCommitmentAuthorization(`Menghapus batas waktu ${rule.appName}`, executeDelete);
      } else {
        confirmAction({
          title: `Hapus Aturan ${rule.appName}?`,
          message: 'Aturan pembatasan untuk aplikasi ini akan dihapus dari daftar.',
          confirmLabel: 'Hapus',
          onConfirm: executeDelete,
        });
      }
    },
    [deleteAppRule, restoreAppRule, requestCommitmentAuthorization, confirmAction, showToast],
  );

  const handleToggleShortFeed = useCallback(
    (platformId: ShortFeedPlatformId) => {
      const current = state.shortFeedRules.find((r) => r.platformId === platformId);
      const meta = SHORT_FEED_PLATFORMS.find((m) => m.id === platformId);
      const label = meta?.name ?? 'Short Feed';

      if (current?.enabled) {
        requestCommitmentAuthorization(`Mematikan perisai ${label}`, () => {
          updateShortFeedRule(platformId, { enabled: false });
          showToast(`Perisai ${label} dinonaktifkan`, 'warning');
        });
        return;
      }

      updateShortFeedRule(platformId, { enabled: true });
      triggerSuccessFeedback();
      showToast(`Perisai ${label} aktif`, 'success');
    },
    [state.shortFeedRules, requestCommitmentAuthorization, updateShortFeedRule, showToast],
  );

  const handleChangeShortFeedMode = useCallback(
    (platformId: ShortFeedPlatformId, mode: ShortFeedMode) => {
      const current = state.shortFeedRules.find((r) => r.platformId === platformId);
      if (current?.mode === 'block' && mode === 'allowance') {
        requestCommitmentAuthorization('Melonggarkan Blokir Total menjadi Kuota Mikro', () => {
          updateShortFeedRule(platformId, { mode });
          showToast('Mode Short Feed diubah ke Kuota Mikro', 'info');
        });
        return;
      }
      updateShortFeedRule(platformId, { mode });
      triggerSuccessFeedback();
      showToast('Mode Blokir Total diaktifkan', 'success');
    },
    [state.shortFeedRules, requestCommitmentAuthorization, updateShortFeedRule, showToast],
  );

  const handleToggleInstagramFeature = useCallback(
    (key: keyof InstagramFeatureShields) => {
      const currentlyEnabled = state.instagramFeatures[key];
      const labels: Record<keyof InstagramFeatureShields, string> = {
        blockExplore: 'Blokir Explore & Search Instagram',
        blockStories: 'Blokir Instagram Stories',
        blockSuggestions: 'Tahan Saran Feed Baru Instagram',
      };
      const label = labels[key];

      if (currentlyEnabled) {
        requestCommitmentAuthorization(`Mematikan ${label}`, () => {
          toggleInstagramFeature(key);
          showToast(`${label} dinonaktifkan`, 'warning');
        });
        return;
      }

      toggleInstagramFeature(key);
      triggerSuccessFeedback();
      showToast(`${label} aktif`, 'success');
    },
    [state.instagramFeatures, requestCommitmentAuthorization, toggleInstagramFeature, showToast],
  );

  const handleToggleFacebookFeature = useCallback(
    (key: keyof FacebookFeatureShields) => {
      const currentlyEnabled = state.facebookFeatures[key];
      const label = 'Blokir Facebook Stories';

      if (currentlyEnabled) {
        requestCommitmentAuthorization(`Mematikan ${label}`, () => {
          toggleFacebookFeature(key);
          showToast(`${label} dinonaktifkan`, 'warning');
        });
        return;
      }

      toggleFacebookFeature(key);
      triggerSuccessFeedback();
      showToast(`${label} aktif`, 'success');
    },
    [state.facebookFeatures, requestCommitmentAuthorization, toggleFacebookFeature, showToast],
  );

  const handleToggleTikTokFeature = useCallback(
    (key: keyof TikTokFeatureShields) => {
      const currentlyEnabled = state.tiktokFeatures[key];
      const label = 'Blokir TikTok Stories';

      if (currentlyEnabled) {
        requestCommitmentAuthorization(`Mematikan ${label}`, () => {
          toggleTikTokFeature(key);
          showToast(`${label} dinonaktifkan`, 'warning');
        });
        return;
      }

      toggleTikTokFeature(key);
      triggerSuccessFeedback();
      showToast(`${label} aktif`, 'success');
    },
    [state.tiktokFeatures, requestCommitmentAuthorization, toggleTikTokFeature, showToast],
  );

  const handleSaveGroup = useCallback(
    (group: Omit<AppLimitGroup, 'id'>, editingId?: string) => {
      const prevGroup = editingId ? state.groups.find((g) => g.id === editingId) : undefined;
      if (prevGroup && prevGroup.isActive && group.dailyLimitMinutes > prevGroup.dailyLimitMinutes) {
        requestCommitmentAuthorization(
          `Menaikkan kuota grup ${group.name} menjadi ${group.dailyLimitMinutes} menit`,
          () => {
            upsertGroup(group, editingId);
            showToast(`Kuota grup ${group.name} diperbarui`, 'info');
          },
        );
        return;
      }

      upsertGroup(group, editingId);
      triggerSuccessFeedback();
      showToast(
        editingId ? `Grup ${group.name} diperbarui` : `Grup kuota ${group.name} diaktifkan`,
        'success',
      );
    },
    [state.groups, requestCommitmentAuthorization, upsertGroup, showToast],
  );

  const handleToggleGroup = useCallback(
    (group: AppLimitGroup) => {
      if (group.isActive) {
        requestCommitmentAuthorization(`Menonaktifkan grup kuota ${group.name}`, () => {
          toggleGroup(group.id);
          showToast(`Grup ${group.name} dinonaktifkan`, 'warning');
        });
        return;
      }
      toggleGroup(group.id);
      triggerSuccessFeedback();
      showToast(`Grup kuota ${group.name} aktif`, 'success');
    },
    [requestCommitmentAuthorization, toggleGroup, showToast],
  );

  const handleDeleteGroup = useCallback(
    (group: AppLimitGroup) => {
      const execute = () => {
        deleteGroup(group.id);
        showToast(`Grup ${group.name} dihapus`, 'info');
      };
      if (group.isActive) {
        requestCommitmentAuthorization(`Menghapus grup kuota ${group.name}`, execute);
      } else {
        execute();
      }
    },
    [deleteGroup, requestCommitmentAuthorization, showToast],
  );

  const handleSaveSchedule = useCallback(
    (input: NewFocusScheduleInput, editingId?: string) => {
      upsertSchedule(input, editingId);
      triggerSuccessFeedback();
      showToast(editingId ? 'Jadwal fokus diperbarui' : 'Jadwal fokus ditambahkan', 'success');
    },
    [upsertSchedule, showToast],
  );

  const handleToggleSchedule = useCallback(
    (schedule: FocusSchedule) => {
      if (schedule.isActive) {
        requestCommitmentAuthorization(`Menonaktifkan jadwal ${schedule.title}`, () => {
          toggleSchedule(schedule.id);
          showToast(`Jadwal ${schedule.title} dijeda`, 'warning');
        });
        return;
      }
      toggleSchedule(schedule.id);
      triggerSuccessFeedback();
      showToast(`Jadwal ${schedule.title} aktif`, 'success');
    },
    [requestCommitmentAuthorization, toggleSchedule, showToast],
  );

  const handleDeleteSchedule = useCallback(
    (schedule: FocusSchedule) => {
      const execute = () => {
        deleteSchedule(schedule.id);
        showToast(`Jadwal ${schedule.title} dihapus`, 'info');
      };
      if (schedule.isActive) {
        requestCommitmentAuthorization(`Menghapus jadwal aktif ${schedule.title}`, execute);
      } else {
        execute();
      }
    },
    [deleteSchedule, requestCommitmentAuthorization, showToast],
  );

  const handleSaveWebsite = useCallback(
    (input: NewWebsiteRuleInput, editingId?: string) => {
      upsertWebsiteRule(input, editingId);
      triggerSuccessFeedback();
      showToast(
        editingId ? `Blokir ${input.pattern} diperbarui` : `Website ${input.pattern} diblokir`,
        'success',
      );
    },
    [upsertWebsiteRule, showToast],
  );

  const handleToggleWebsite = useCallback(
    (rule: WebsiteRule) => {
      if (rule.isActive) {
        requestCommitmentAuthorization(`Mematikan blokir website ${rule.pattern}`, () => {
          toggleWebsiteRule(rule.id);
          showToast(`Blokir ${rule.pattern} dijeda`, 'warning');
        });
        return;
      }
      toggleWebsiteRule(rule.id);
      triggerSuccessFeedback();
      showToast(`Blokir ${rule.pattern} aktif`, 'success');
    },
    [requestCommitmentAuthorization, toggleWebsiteRule, showToast],
  );

  const handleDeleteWebsite = useCallback(
    (rule: WebsiteRule) => {
      const execute = () => {
        deleteWebsiteRule(rule.id);
        showToast(`Aturan ${rule.pattern} dihapus`, 'info');
      };
      if (rule.isActive) {
        requestCommitmentAuthorization(`Menghapus blokir website ${rule.pattern}`, execute);
      } else {
        execute();
      }
    },
    [deleteWebsiteRule, requestCommitmentAuthorization, showToast],
  );

  const updateCommitmentSettings = useCallback(
    async (next: CommitmentLockSettings, newPin?: string, clearPin?: boolean) => {
      if (newPin) {
        await saveStoredPin(newPin);
        setHasPin(true);
      } else if (clearPin) {
        await clearStoredPin();
        setHasPin(false);
      }
      setCommitmentSettings(next);
      await saveCommitmentLockSettings(next);
      if (!next.appLockEnabled) {
        setIsLocked(false);
      }
    },
    [],
  );

  const handleRequestChangeStrictness = useCallback(
    (nextLevel: StrictnessLevel) => {
      const rank: Record<StrictnessLevel, number> = {
        mindful: 1,
        friction: 2,
        strict: 3,
      };
      const currentRank = rank[commitmentSettings.strictnessLevel];
      const nextRank = rank[nextLevel];

      if (nextRank < currentRank) {
        requestCommitmentAuthorization('Menurunkan tingkat ketegasan komitmen', () => {
          void updateCommitmentSettings({
            ...commitmentSettings,
            strictnessLevel: nextLevel,
          });
          showToast('Tingkat ketegasan diperbarui', 'info');
        });
        return;
      }

      void updateCommitmentSettings({
        ...commitmentSettings,
        strictnessLevel: nextLevel,
      });
      triggerSuccessFeedback();
      showToast('Tingkat ketegasan ditingkatkan', 'success');
    },
    [commitmentSettings, requestCommitmentAuthorization, updateCommitmentSettings, showToast],
  );

  useEffect(() => {
    if (!engineHealth.permissions.deviceAdmin || !pendingEnableUninstallRef.current) return;
    pendingEnableUninstallRef.current = false;
    void updateCommitmentSettings({
      ...commitmentSettings,
      uninstallProtectionEnabled: true,
    });
    triggerSuccessFeedback();
    showToast('Perlindungan Uninstall aktif (Device Admin + Aksesibilitas)', 'success');
  }, [
    engineHealth.permissions.deviceAdmin,
    commitmentSettings,
    updateCommitmentSettings,
    showToast,
  ]);

  const handleToggleAdultContentBlock = useCallback(() => {
    if (state.adultContentBlockEnabled) {
      requestCommitmentAuthorization('Mematikan Blokir Konten Dewasa (NSFW)', () => {
        toggleAdultContentBlock();
        showToast('Blokir Konten Dewasa dinonaktifkan', 'warning');
      });
      return;
    }
    toggleAdultContentBlock();
    triggerSuccessFeedback();
    showToast('Blokir Konten Dewasa (NSFW) aktif', 'success');
  }, [
    state.adultContentBlockEnabled,
    requestCommitmentAuthorization,
    toggleAdultContentBlock,
    showToast,
  ]);

  const handleToggleUninstallProtection = useCallback(() => {
    if (!engineHealth.nativeAvailable) {
      showToast('Perlindungan Uninstall hanya aktif di build APK Android', 'warning');
      return;
    }

    if (!commitmentSettings.uninstallProtectionEnabled) {
      if (!engineHealth.permissions.deviceAdmin) {
        pendingEnableUninstallRef.current = true;
        suppressNextBackgroundLockRef.current = true;
        void engineHealth.openPermission('device_admin');
        return;
      }
      void updateCommitmentSettings({
        ...commitmentSettings,
        uninstallProtectionEnabled: true,
      });
      triggerSuccessFeedback();
      showToast('Perlindungan Uninstall aktif', 'success');
      return;
    }

    requestCommitmentAuthorization('Mematikan Perlindungan Uninstall App Blocker', () => {
      void (async () => {
        await disableNativeDeviceAdmin();
        await updateCommitmentSettings({
          ...commitmentSettings,
          uninstallProtectionEnabled: false,
        });
        await engineHealth.refreshPermissions();
        showToast('Perlindungan Uninstall dinonaktifkan — App dapat dihapus normal', 'warning');
      })();
    });
  }, [
    engineHealth,
    commitmentSettings,
    updateCommitmentSettings,
    requestCommitmentAuthorization,
    showToast,
  ]);

  const headerTitle =
    activeTab === 'focus'
      ? 'App Blocker'
      : activeTab === 'rules'
        ? 'Aturan & Perisai'
        : 'Statistik Fokus';

  if (!lockLoaded) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (commitmentSettings.appLockEnabled && isLocked) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AppLockScreen
          biometricEnabled={commitmentSettings.biometricEnabled}
          biometricSupport={biometricSupport}
          onUnlock={() => setIsLocked(false)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <Text style={styles.topTitle}>{headerTitle}</Text>
          <View
            style={[
              styles.engineDot,
              {
                backgroundColor: !state.masterEnabled
                  ? colors.neutral
                  : engineHealth.nativeAvailable && !engineHealth.coreReady
                    ? colors.warning
                    : colors.safe,
              },
            ]}
          />
        </View>

        <View style={styles.topActions}>
          <Pressable
            style={styles.iconCircleBtn}
            onPress={() => setSettingsVisible(true)}
            hitSlop={8}
            accessibilityLabel="Buka pengaturan"
          >
            <Ionicons name="settings-outline" size={19} color={colors.text} />
          </Pressable>

          <Pressable
            style={styles.quickActionPill}
            onPress={() => {
              if (activeTab === 'rules') {
                if (rulesSectionTab === 'schedules') {
                  setEditingSchedule(null);
                  setScheduleModalVisible(true);
                } else if (rulesSectionTab === 'websites') {
                  setEditingWebsite(null);
                  setWebsiteModalVisible(true);
                } else {
                  setEditingRule(null);
                  setRuleBuilderVisible(true);
                }
              } else {
                setQuickFocusModalVisible(true);
              }
            }}
            accessibilityLabel="Mulai fokus atau tambah aturan"
          >
            <Ionicons
              name={
                activeTab === 'rules'
                  ? 'add'
                  : quickFocus.active
                    ? 'flame'
                    : 'shield-checkmark'
              }
              size={17}
              color="#FFFFFF"
            />
            <Text style={styles.quickActionText}>
              {activeTab === 'rules'
                ? 'Tambah'
                : quickFocus.active
                  ? 'Aktif'
                  : 'Fokus'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Main 3-Tab Horizontal Pager */}
      <View
        style={styles.content}
        onLayout={(e) => {
          const nextWidth = e.nativeEvent.layout.width;
          if (nextWidth > 0 && Math.abs(nextWidth - pagerWidth) > 0.5) {
            setPagerWidth(nextWidth);
          }
        }}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <AnimatedPagerScrollView
            ref={pagerScrollRef}
            horizontal
            pagingEnabled
            bounces={false}
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={handlePagerScroll}
            onScrollEndDrag={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
              const velocityX = e.nativeEvent.velocity?.x ?? 0;
              if (Math.abs(velocityX) < 0.05) {
                syncActiveTabFromOffset(e.nativeEvent.contentOffset.x);
              }
            }}
            onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
              syncActiveTabFromOffset(e.nativeEvent.contentOffset.x);
            }}
            contentContainerStyle={styles.pagerContent}
            style={styles.pagerScroll}
          >
            <Animated.View style={[styles.pagePane, getPageAnimatedStyle(0)]}>
              <FocusDashboardScreen
                masterEnabled={state.masterEnabled}
                isShieldPaused={isShieldPaused}
                pauseRemainingMs={pauseRemainingMs}
                nativeAvailable={engineHealth.nativeAvailable}
                coreReady={engineHealth.coreReady}
                missingCoreCount={engineHealth.missingCoreCount}
                totalBudgetMinutes={totalBudgetMinutes}
                usedMinutesToday={usedMinutesToday}
                remainingBudgetMinutes={remainingBudgetMinutes}
                shortsBlockedToday={shortsBlockedToday}
                savedMinutesToday={savedMinutesToday}
                streakDays={streakDays}
                strictnessLevel={commitmentSettings.strictnessLevel}
                quickFocus={quickFocus}
                quickFocusRemainingMs={quickFocusRemainingMs}
                appRules={visibleAppRules}
                groups={state.groups}
                schedules={state.schedules}
                installedApps={installedApps}
                shortFeedPlatforms={visibleShortFeedPlatforms}
                shortFeedRules={state.shortFeedRules}
                instagramFeatures={state.instagramFeatures}
                facebookFeatures={state.facebookFeatures}
                tiktokFeatures={state.tiktokFeatures}
                todayLog={todayLog}
                scrollToTopSignal={scrollTopSignals.focus}
                onOpenPermissions={() => setPermissionsVisible(true)}
                onToggleMaster={handleToggleMaster}
                onOpenQuickFocus={() => setQuickFocusModalVisible(true)}
                onOpenAddRule={() => {
                  setEditingRule(null);
                  setRuleBuilderVisible(true);
                }}
                onOpenAddWebsite={() => {
                  setEditingWebsite(null);
                  setWebsiteModalVisible(true);
                }}
                onEditAppRule={(rule) => {
                  setEditingRule(rule);
                  setRuleBuilderVisible(true);
                }}
                onToggleAppRule={handleToggleAppRule}
                onEditGroup={(grp) => {
                  setEditingGroup(grp);
                  setGroupModalVisible(true);
                }}
                onToggleGroup={handleToggleGroup}
                onEditSchedule={(sched) => {
                  setEditingSchedule(sched);
                  setScheduleModalVisible(true);
                }}
                onToggleSchedule={handleToggleSchedule}
                onToggleShortFeed={handleToggleShortFeed}
                onChangeShortFeedMode={handleChangeShortFeedMode}
                onChangeShortFeedAllowance={(pid, min) => {
                  updateShortFeedRule(pid, { allowanceMinutes: min });
                  showToast(`Kuota mikro diubah ke ${min} menit`, 'info');
                }}
                onToggleInstagramFeature={handleToggleInstagramFeature}
                onToggleFacebookFeature={handleToggleFacebookFeature}
                onToggleTikTokFeature={handleToggleTikTokFeature}
                onNavigateToShortFeeds={() => {
                  setRulesSectionTab('shorts');
                  navigateToTab('rules');
                }}
                onNavigateToSchedules={() => {
                  setRulesSectionTab('schedules');
                  navigateToTab('rules');
                }}
                onNavigateToAllRules={() => {
                  setRulesSectionTab('apps');
                  navigateToTab('rules');
                }}
                onNavigateToInsights={() => navigateToTab('insights')}
              />
            </Animated.View>

            <Animated.View style={[styles.pagePane, getPageAnimatedStyle(1)]}>
              <RulesScreen
                sectionTab={rulesSectionTab}
                appRules={visibleAppRules}
                groups={state.groups}
                installedApps={installedApps}
                shortFeedPlatforms={visibleShortFeedPlatforms}
                shortFeedRules={state.shortFeedRules}
                instagramFeatures={state.instagramFeatures}
                facebookFeatures={state.facebookFeatures}
                tiktokFeatures={state.tiktokFeatures}
                websiteRules={state.websiteRules}
                adultContentBlockEnabled={Boolean(state.adultContentBlockEnabled)}
                schedules={state.schedules}
                todayLog={todayLog}
                scrollToTopSignal={scrollTopSignals.rules}
                onChangeSectionTab={setRulesSectionTab}
                onOpenAddRule={() => {
                  setEditingRule(null);
                  setRuleBuilderVisible(true);
                }}
                onEditAppRule={(rule) => {
                  setEditingRule(rule);
                  setRuleBuilderVisible(true);
                }}
                onToggleAppRule={handleToggleAppRule}
                onOpenAddGroup={() => {
                  setEditingGroup(null);
                  setGroupModalVisible(true);
                }}
                onEditGroup={(grp) => {
                  setEditingGroup(grp);
                  setGroupModalVisible(true);
                }}
                onToggleGroup={handleToggleGroup}
                onToggleShortFeed={handleToggleShortFeed}
                onToggleInstagramFeature={handleToggleInstagramFeature}
                onToggleFacebookFeature={handleToggleFacebookFeature}
                onToggleTikTokFeature={handleToggleTikTokFeature}
                onChangeShortFeedMode={handleChangeShortFeedMode}
                onChangeShortFeedAllowance={(pid, min) => {
                  updateShortFeedRule(pid, { allowanceMinutes: min });
                  showToast(`Kuota mikro diubah ke ${min} menit`, 'info');
                }}
                onOpenAddWebsite={() => {
                  setEditingWebsite(null);
                  setWebsiteModalVisible(true);
                }}
                onToggleAdultContentBlock={handleToggleAdultContentBlock}
                onEditWebsite={(rule) => {
                  setEditingWebsite(rule);
                  setWebsiteModalVisible(true);
                }}
                onToggleWebsite={handleToggleWebsite}
                onOpenAddSchedule={() => {
                  setEditingSchedule(null);
                  setScheduleModalVisible(true);
                }}
                onEditSchedule={(sched) => {
                  setEditingSchedule(sched);
                  setScheduleModalVisible(true);
                }}
                onToggleSchedule={handleToggleSchedule}
              />
            </Animated.View>

            <Animated.View style={[styles.pagePane, getPageAnimatedStyle(2)]}>
              <InsightsScreen
                dailyLogs={state.dailyLogs}
                appRules={visibleAppRules}
                installedApps={allKnownApps}
                appCategoryOverrides={state.appCategoryOverrides}
                onUpdateAppCategory={(pkg, next) => {
                  setAppCategoryOverride(pkg, next);
                  showToast(
                    next ? 'Kategori aplikasi diperbarui' : 'Kategori dikembalikan ke otomatis',
                    'info',
                  );
                }}
                todayIso={todayIso}
                totalBudgetMinutes={totalBudgetMinutes}
                streakDays={streakDays}
                scrollToTopSignal={scrollTopSignals.insights}
              />
            </Animated.View>
          </AnimatedPagerScrollView>
        )}
      </View>

      {/* Bottom Navigation Bar with Sliding Top-Line Indicator */}
      <View
        style={styles.bottomNav}
        onLayout={(e) => {
          const nextWidth = e.nativeEvent.layout.width;
          if (nextWidth > 0 && Math.abs(nextWidth - bottomNavWidth) > 0.5) {
            setBottomNavWidth(nextWidth);
          }
        }}
      >
        {bottomNavWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.navIndicator,
              {
                left: (bottomNavWidth / TABS.length - 36) / 2,
                transform: [
                  {
                    translateX: scrollProgress.interpolate({
                      inputRange: [0, 1, 2],
                      outputRange: [
                        0,
                        bottomNavWidth / TABS.length,
                        (bottomNavWidth / TABS.length) * 2,
                      ],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          />
        ) : null}

        {TABS.map((tab, index) => {
          const active = activeTab === tab.key;
          const itemScale = scrollProgress.interpolate({
            inputRange: [index - 1, index, index + 1],
            outputRange: [0.95, 1.07, 0.95],
            extrapolate: 'clamp',
          });
          const itemOpacity = scrollProgress.interpolate({
            inputRange: [index - 1, index, index + 1],
            outputRange: [0.68, 1, 0.68],
            extrapolate: 'clamp',
          });

          return (
            <Pressable
              key={tab.key}
              style={styles.navItem}
              onPress={() => {
                triggerSubtleFeedback(10);
                if (activeTab === tab.key) {
                  setScrollTopSignals((prev) => ({
                    ...prev,
                    [tab.key]: prev[tab.key] + 1,
                  }));
                  return;
                }
                navigateToTab(tab.key);
              }}
            >
              <Animated.View
                style={[
                  styles.navItemContent,
                  {
                    opacity: itemOpacity,
                    transform: [{ scale: itemScale }],
                  },
                ]}
              >
                <Ionicons
                  name={tab.icon}
                  size={22}
                  color={active ? colors.primary : colors.textMuted}
                />
                <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                  {tab.label}
                </Text>
              </Animated.View>
            </Pressable>
          );
        })}
      </View>

      {/* Modals */}
      <QuickFocusModal
        visible={quickFocusModalVisible}
        quickFocus={quickFocus}
        quickFocusRemainingMs={quickFocusRemainingMs}
        onStart={(mins, title, strict) => {
          startQuickFocus(mins, title, strict);
          triggerSuccessFeedback();
          showToast(`Sesi ${title} (${mins} menit) dimulai`, 'success');
        }}
        onRequestStop={() => {
          requestCommitmentAuthorization('Mengakhiri sesi fokus lebih awal', () => {
            stopQuickFocus();
            showToast('Sesi fokus dihentikan', 'warning');
          });
        }}
        onClose={() => setQuickFocusModalVisible(false)}
      />

      <PauseShieldModal
        visible={pauseModalVisible}
        onSelectPause={(durationMinutes) => {
          pauseShield(durationMinutes);
          triggerSuccessFeedback();
          showToast(
            durationMinutes
              ? `Mode Pause aktif selama ${durationMinutes} menit`
              : 'Mode Pause aktif sampai dinyalakan lagi',
            'warning',
          );
        }}
        onClose={() => setPauseModalVisible(false)}
      />

      <RuleBuilderModal
        visible={ruleBuilderVisible}
        nativeAvailable={engineHealth.nativeAvailable}
        installedApps={installedApps}
        refreshingApps={refreshingApps}
        existingRules={visibleAppRules}
        schedules={state.schedules}
        editingRule={editingRule}
        onRefreshApps={() => void refreshInstalledApps()}
        onSave={handleSaveAppRule}
        onSyncAppSchedules={syncAppSchedules}
        onDelete={handleDeleteAppRule}
        onClose={() => {
          setRuleBuilderVisible(false);
          setEditingRule(null);
        }}
      />

      <ScheduleFormModal
        visible={scheduleModalVisible}
        installedApps={installedApps}
        websiteRules={state.websiteRules}
        editingSchedule={editingSchedule}
        onSave={handleSaveSchedule}
        onDelete={handleDeleteSchedule}
        onClose={() => {
          setScheduleModalVisible(false);
          setEditingSchedule(null);
        }}
      />

      <WebsiteRuleModal
        visible={websiteModalVisible}
        editingRule={editingWebsite}
        onSave={handleSaveWebsite}
        onDelete={handleDeleteWebsite}
        onClose={() => {
          setWebsiteModalVisible(false);
          setEditingWebsite(null);
        }}
      />

      <GroupBuilderModal
        visible={groupModalVisible}
        installedApps={installedApps}
        editingGroup={editingGroup}
        onSave={handleSaveGroup}
        onDelete={handleDeleteGroup}
        onClose={() => {
          setGroupModalVisible(false);
          setEditingGroup(null);
        }}
      />

      <PermissionSetupSheet
        visible={permissionsVisible}
        nativeAvailable={engineHealth.nativeAvailable}
        permissions={engineHealth.permissions}
        onOpenPermission={(target) => {
          suppressNextBackgroundLockRef.current = true;
          void engineHealth.openPermission(target);
        }}
        onRefresh={() => void engineHealth.refreshPermissions()}
        onClose={() => setPermissionsVisible(false)}
      />

      <SettingsModal
        visible={settingsVisible}
        nativeAvailable={engineHealth.nativeAvailable}
        coreReady={engineHealth.coreReady}
        missingCoreCount={engineHealth.missingCoreCount}
        deviceAdminActive={engineHealth.permissions.deviceAdmin}
        adultContentBlockEnabled={Boolean(state.adultContentBlockEnabled)}
        commitmentSettings={commitmentSettings}
        hasPin={hasPin}
        biometricSupport={biometricSupport}
        notificationSettings={notificationSettings}
        statusPreviewInfo={statusPreviewInfo}
        onOpenPermissions={() => setPermissionsVisible(true)}
        onToggleUninstallProtection={handleToggleUninstallProtection}
        onToggleAdultContentBlock={handleToggleAdultContentBlock}
        onRepairDeviceAdmin={() => {
          pendingEnableUninstallRef.current = true;
          suppressNextBackgroundLockRef.current = true;
          void engineHealth.openPermission('device_admin');
        }}
        onUpdateCommitmentSettings={updateCommitmentSettings}
        onRequestChangeStrictness={handleRequestChangeStrictness}
        onUpdateNotificationSettings={updateNotificationSettings}
        onClose={() => setSettingsVisible(false)}
      />

      <CommitmentGateModal
        visible={guardedAction !== null}
        actionLabel={guardedAction?.label ?? 'Konfirmasi perubahan aturan'}
        strictnessLevel={commitmentSettings.strictnessLevel}
        hasPin={hasPin}
        biometricEnabled={commitmentSettings.biometricEnabled}
        biometricSupport={biometricSupport}
        onAuthorized={() => {
          const act = guardedAction;
          setGuardedAction(null);
          act?.run();
        }}
        onClose={() => setGuardedAction(null)}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <DialogProvider>
            <AppShell />
          </DialogProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    topLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    topTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
    },
    engineDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginTop: 2,
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    iconCircleBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickActionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
    },
    quickActionText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
    content: {
      flex: 1,
    },
    pagerScroll: {
      flex: 1,
    },
    pagerContent: {
      flexGrow: 1,
    },
    pagePane: {
      height: '100%',
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bottomNav: {
      position: 'relative',
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
      paddingBottom: 8,
    },
    navIndicator: {
      position: 'absolute',
      top: 0,
      width: 36,
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.primary,
    },
    navItem: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navItemContent: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    navLabel: {
      fontSize: 11,
      fontWeight: '500',
      color: colors.textMuted,
    },
    navLabelActive: {
      color: colors.primary,
      fontWeight: '700',
    },
  });
