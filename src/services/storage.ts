import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_APP_RULES,
  DEFAULT_FACEBOOK_FEATURES,
  DEFAULT_GROUPS,
  DEFAULT_INSTAGRAM_FEATURES,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SCHEDULES,
  DEFAULT_SHORT_FEED_RULES,
  DEFAULT_TIKTOK_FEATURES,
  DEFAULT_WEBSITE_RULES,
  POPULAR_APPS_CATALOG,
} from '../constants/defaults';
import {
  BlockerNotificationSettings,
  BlockerState,
  DailyFocusLog,
  QuickFocusSession,
} from '../types/blocker';
import {
  computeTotalDailyBudgetMinutes,
  createEmptyDailyLog,
  getIsoDateFromTimestamp,
  getTodayIsoDate,
} from '../utils/timeFormat';

const BLOCKER_STATE_STORAGE_KEY = '@app_blocker_state_v1';
const QUICK_FOCUS_STORAGE_KEY = '@app_blocker_quick_focus_v1';
const NOTIF_SETTINGS_STORAGE_KEY = '@app_blocker_notifications_v1';

export const EMPTY_QUICK_FOCUS: QuickFocusSession = {
  active: false,
  title: 'Sesi Fokus Instan',
  durationMinutes: 25,
  startedAtMs: 0,
  endsAtMs: 0,
  strict: false,
  targetPackages: [],
};

export function createDefaultBlockerState(): BlockerState {
  const today = getTodayIsoDate();
  const budgetSnapshot = computeTotalDailyBudgetMinutes(DEFAULT_APP_RULES);
  const initialLog: DailyFocusLog = {
    date: today,
    usageSecondsByPkg: {},
    opensByPkg: {},
    cooldownUntilByPkg: {},
    extensionMinutesByPkg: {},
    shortBlockedByPlatform: {},
    shortSecondsByPlatform: {},
    websiteBlockedByPattern: {},
    featureBlockedById: {},
    interventionsCount: 0,
    focusSessionsCompleted: 0,
    focusSessionMinutes: 0,
    budgetMinutesSnapshot: budgetSnapshot,
  };

  return {
    masterEnabled: true,
    adultContentBlockEnabled: false,
    appRules: DEFAULT_APP_RULES,
    groups: DEFAULT_GROUPS,
    shortFeedRules: DEFAULT_SHORT_FEED_RULES,
    instagramFeatures: DEFAULT_INSTAGRAM_FEATURES,
    facebookFeatures: DEFAULT_FACEBOOK_FEATURES,
    tiktokFeatures: DEFAULT_TIKTOK_FEATURES,
    websiteRules: DEFAULT_WEBSITE_RULES,
    schedules: DEFAULT_SCHEDULES,
    dailyLogs: {
      [today]: initialLog,
    },
  };
}

export async function loadBlockerState(): Promise<BlockerState> {
  try {
    const raw = await AsyncStorage.getItem(BLOCKER_STATE_STORAGE_KEY);
    if (!raw) {
      return createDefaultBlockerState();
    }
    const parsed = JSON.parse(raw) as Partial<BlockerState>;
    const defaults = createDefaultBlockerState();

    const rawAppRules = Array.isArray(parsed.appRules) ? parsed.appRules : defaults.appRules;
    const appRules = rawAppRules.map((rule) => {
      const migratedIcon = normalizeLegacyIconName(rule.packageName, rule.iconName);
      return migratedIcon === rule.iconName ? rule : { ...rule, iconName: migratedIcon };
    });
    const groups = Array.isArray(parsed.groups) ? parsed.groups : defaults.groups;
    const schedules = Array.isArray(parsed.schedules) ? parsed.schedules : defaults.schedules;

    // Ensure all 4 supported short-feed platforms exist even if upgrading schema
    const savedShorts = Array.isArray(parsed.shortFeedRules) ? parsed.shortFeedRules : [];
    const shortFeedRules = DEFAULT_SHORT_FEED_RULES.map((defRule) => {
      const match = savedShorts.find((item) => item.platformId === defRule.platformId);
      return match
        ? {
            platformId: defRule.platformId,
            enabled: Boolean(match.enabled),
            mode: match.mode === 'allowance' ? ('allowance' as const) : ('block' as const),
            allowanceMinutes:
              typeof match.allowanceMinutes === 'number' && match.allowanceMinutes > 0
                ? Math.round(match.allowanceMinutes)
                : defRule.allowanceMinutes,
          }
        : defRule;
    });

    const dailyLogs =
      parsed.dailyLogs && typeof parsed.dailyLogs === 'object' && !Array.isArray(parsed.dailyLogs)
        ? parsed.dailyLogs
        : defaults.dailyLogs;

    const websiteRules = Array.isArray(parsed.websiteRules)
      ? parsed.websiteRules.map((w) => ({
          ...w,
          matchType:
            w.matchType === 'exact' || w.matchType === 'starting' || w.matchType === 'domain'
              ? w.matchType
              : w.pattern?.includes('/')
                ? ('starting' as const)
                : ('domain' as const),
        }))
      : defaults.websiteRules;

    const rawIg = parsed.instagramFeatures;
    const instagramFeatures = {
      blockExplore: Boolean(rawIg?.blockExplore),
      blockStories: Boolean(rawIg?.blockStories),
      blockSuggestions: Boolean(rawIg?.blockSuggestions),
    };

    const rawFb = parsed.facebookFeatures;
    const facebookFeatures = {
      blockStories: Boolean(rawFb?.blockStories),
    };

    const rawTt = parsed.tiktokFeatures;
    const tiktokFeatures = {
      blockStories: Boolean(rawTt?.blockStories),
    };

    const appCategoryOverrides =
      parsed.appCategoryOverrides &&
      typeof parsed.appCategoryOverrides === 'object' &&
      !Array.isArray(parsed.appCategoryOverrides)
        ? parsed.appCategoryOverrides
        : {};

    const now = Date.now();
    const rawMasterEnabled =
      typeof parsed.masterEnabled === 'boolean' ? parsed.masterEnabled : true;
    const rawPausedUntilMs =
      typeof parsed.pausedUntilMs === 'number' && Number.isFinite(parsed.pausedUntilMs)
        ? parsed.pausedUntilMs
        : 0;
    const rawPausedStartedAtMs =
      typeof parsed.pausedStartedAtMs === 'number' && Number.isFinite(parsed.pausedStartedAtMs)
        ? parsed.pausedStartedAtMs
        : 0;
    const rawPausedDurationMinutes =
      typeof parsed.pausedDurationMinutes === 'number' &&
      Number.isFinite(parsed.pausedDurationMinutes) &&
      parsed.pausedDurationMinutes > 0
        ? parsed.pausedDurationMinutes
        : 0;

    let pausedUntilMs = 0;
    let pausedDurationMinutes = 0;
    let pausedStartedAtMs = 0;
    let expiredPauseToFlush = false;

    if (rawPausedUntilMs > now) {
      pausedUntilMs = rawPausedUntilMs;
      pausedDurationMinutes = rawPausedDurationMinutes;
      pausedStartedAtMs = rawPausedStartedAtMs;
    } else if (rawPausedUntilMs > 0) {
      // Timed Pause expired while app was closed -> finalize its actual duration into the log
      const elapsedMin =
        rawPausedStartedAtMs > 0
          ? Math.max(1, Math.round((rawPausedUntilMs - rawPausedStartedAtMs) / 60_000))
          : rawPausedDurationMinutes;
      if (elapsedMin > 0) {
        const dateKey = getIsoDateFromTimestamp(
          rawPausedStartedAtMs > 0 ? rawPausedStartedAtMs : rawPausedUntilMs,
        );
        const budget = computeTotalDailyBudgetMinutes(appRules, groups);
        const existing = dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budget);
        dailyLogs[dateKey] = {
          ...existing,
          pauseMinutes: (existing.pauseMinutes ?? 0) + elapsedMin,
        };
      }
      expiredPauseToFlush = true;
    } else if (!rawMasterEnabled) {
      pausedStartedAtMs = rawPausedStartedAtMs;
    }

    const hydrated: BlockerState = {
      masterEnabled: rawMasterEnabled,
      pausedUntilMs,
      pausedDurationMinutes,
      pausedStartedAtMs,
      adultContentBlockEnabled: Boolean(parsed.adultContentBlockEnabled),
      appRules,
      groups,
      shortFeedRules,
      instagramFeatures,
      facebookFeatures,
      tiktokFeatures,
      websiteRules,
      schedules,
      dailyLogs,
      appCategoryOverrides,
    };

    if (expiredPauseToFlush) {
      void saveBlockerState(hydrated);
    }

    return hydrated;
  } catch {
    return createDefaultBlockerState();
  }
}

export async function saveBlockerState(state: BlockerState): Promise<void> {
  await AsyncStorage.setItem(BLOCKER_STATE_STORAGE_KEY, JSON.stringify(state));
}

export async function loadQuickFocusSession(): Promise<QuickFocusSession> {
  try {
    const raw = await AsyncStorage.getItem(QUICK_FOCUS_STORAGE_KEY);
    if (!raw) return EMPTY_QUICK_FOCUS;
    const parsed = JSON.parse(raw) as Partial<QuickFocusSession>;
    if (!parsed.active || typeof parsed.endsAtMs !== 'number' || parsed.endsAtMs <= Date.now()) {
      return EMPTY_QUICK_FOCUS;
    }
    return {
      active: true,
      title: typeof parsed.title === 'string' && parsed.title ? parsed.title : 'Sesi Fokus Instan',
      durationMinutes:
        typeof parsed.durationMinutes === 'number' && parsed.durationMinutes > 0
          ? parsed.durationMinutes
          : 25,
      startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : Date.now(),
      endsAtMs: parsed.endsAtMs,
      strict: Boolean(parsed.strict),
      targetPackages: Array.isArray(parsed.targetPackages) ? parsed.targetPackages : [],
    };
  } catch {
    return EMPTY_QUICK_FOCUS;
  }
}

export async function saveQuickFocusSession(session: QuickFocusSession): Promise<void> {
  await AsyncStorage.setItem(QUICK_FOCUS_STORAGE_KEY, JSON.stringify(session));
}

export async function loadNotificationSettings(): Promise<BlockerNotificationSettings> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BlockerNotificationSettings>;
    return {
      gentleReminderEnabled:
        typeof parsed.gentleReminderEnabled === 'boolean'
          ? parsed.gentleReminderEnabled
          : DEFAULT_NOTIFICATION_SETTINGS.gentleReminderEnabled,
      dailyRecapEnabled: Boolean(parsed.dailyRecapEnabled),
      dailyRecapHour:
        typeof parsed.dailyRecapHour === 'number' &&
        parsed.dailyRecapHour >= 0 &&
        parsed.dailyRecapHour <= 23
          ? parsed.dailyRecapHour
          : DEFAULT_NOTIFICATION_SETTINGS.dailyRecapHour,
      dailyRecapMinute:
        typeof parsed.dailyRecapMinute === 'number' &&
        parsed.dailyRecapMinute >= 0 &&
        parsed.dailyRecapMinute <= 59
          ? parsed.dailyRecapMinute
          : DEFAULT_NOTIFICATION_SETTINGS.dailyRecapMinute,
      ongoingStatusEnabled: Boolean(parsed.ongoingStatusEnabled),
      statusTemplate:
        typeof parsed.statusTemplate === 'string' && parsed.statusTemplate.trim()
          ? parsed.statusTemplate
          : DEFAULT_NOTIFICATION_SETTINGS.statusTemplate,
    };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

export async function saveNotificationSettings(
  settings: BlockerNotificationSettings,
): Promise<void> {
  await AsyncStorage.setItem(NOTIF_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

const PACKAGE_ALIAS_TO_CATALOG: Record<string, string> = {
  'com.zhiliaoapp.musically': 'com.ss.android.ugc.trill',
  'com.zhiliaoapp.musically.go': 'com.ss.android.ugc.trill',
  'com.ss.android.ugc.aweme.lite': 'com.ss.android.ugc.aweme',
  'com.instagram.lite': 'com.instagram.android',
  'com.facebook.lite': 'com.facebook.katana',
  'app.revanced.android.youtube': 'com.google.android.youtube',
  'app.rvx.android.youtube': 'com.google.android.youtube',
  'com.vanced.android.youtube': 'com.google.android.youtube',
  'com.twitter.android.lite': 'com.twitter.android',
};

export function normalizeLegacyIconName(packageName: string, iconName?: string): string {
  const canonicalPkg = PACKAGE_ALIAS_TO_CATALOG[packageName] ?? packageName;
  if (canonicalPkg === 'com.ss.android.ugc.trill' && (!iconName || iconName === 'logo-tiktok')) {
    return 'musical-notes';
  }
  if (canonicalPkg === 'com.twitter.android' && iconName === 'chatbubbles-outline') {
    return 'logo-x';
  }
  if (canonicalPkg === 'com.instagram.barcelona' && iconName === 'at-outline') {
    return 'logo-threads';
  }
  return iconName || 'apps-outline';
}

export function lookupCatalogAppMeta(packageName: string, fallbackName?: string) {
  const canonicalPkg = PACKAGE_ALIAS_TO_CATALOG[packageName] ?? packageName;
  const found = POPULAR_APPS_CATALOG.find((item) => item.packageName === canonicalPkg);
  if (found) {
    return {
      ...found,
      packageName,
      appName: fallbackName || found.appName,
    };
  }
  return {
    packageName,
    appName: fallbackName || packageName,
    iconName: 'apps-outline',
    color: '#0F766E',
    categoryLabel: 'Aplikasi',
  };
}
