import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import {
  addEngineEventListener,
  getNativeInstalledApps,
  getNativeTodayRuntimeSnapshot,
  isBlockerEngineNativeAvailable,
  resolveNativePackagesMeta,
  syncNativeEngineConfig,
} from '../../modules/blocker-engine';
import { POPULAR_APPS_CATALOG, SHORT_FEED_PLATFORMS, ShortFeedPlatformMeta } from '../constants/defaults';
import { ActiveTheme } from '../constants/theme';
import { StrictnessLevel } from '../services/commitmentLock';
import { formatFocusStatusTitle } from '../services/notifications';
import {
  createDefaultBlockerState,
  EMPTY_QUICK_FOCUS,
  loadBlockerState,
  loadQuickFocusSession,
  lookupCatalogAppMeta,
  saveBlockerState,
  saveQuickFocusSession,
} from '../services/storage';
import {
  AppCategoryOverride,
  AppLimitGroup,
  AppLimitRule,
  BlockerNotificationSettings,
  BlockerState,
  DailyFocusLog,
  FacebookFeatureShields,
  FocusSchedule,
  InstalledAppInfo,
  InstagramFeatureShields,
  NewAppLimitRuleInput,
  NewFocusScheduleInput,
  NewWebsiteRuleInput,
  QuickFocusSession,
  ShortFeedMode,
  ShortFeedPlatformId,
  TikTokFeatureShields,
  WebsiteRule,
} from '../types/blocker';
import {
  calculateFocusStreak,
  computeTotalDailyBudgetMinutes,
  computeTrackedUsageSeconds,
  countAppBlocksForLog,
  countShortBlocksForLog,
  countWebsiteBlocksForLog,
  createEmptyDailyLog,
  getIsoDateFromTimestamp,
  getTodayIsoDate,
  sumRecordValues,
} from '../utils/timeFormat';

interface UseBlockerDataParams {
  activeTheme: ActiveTheme;
  accentColor: string;
  strictnessLevel: StrictnessLevel;
  uninstallProtectionEnabled: boolean;
  notificationSettings: BlockerNotificationSettings;
}

export function useBlockerData({
  activeTheme,
  accentColor,
  strictnessLevel,
  uninstallProtectionEnabled,
  notificationSettings,
}: UseBlockerDataParams) {
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<BlockerState>(() => createDefaultBlockerState());
  const [quickFocus, setQuickFocus] = useState<QuickFocusSession>(EMPTY_QUICK_FOCUS);
  const [installedApps, setInstalledApps] = useState<InstalledAppInfo[]>(POPULAR_APPS_CATALOG);
  const [extraResolvedApps, setExtraResolvedApps] = useState<Record<string, InstalledAppInfo>>({});
  const [installedAppsLoaded, setInstalledAppsLoaded] = useState(false);
  const [refreshingApps, setRefreshingApps] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const stateRef = useRef(state);
  stateRef.current = state;
  const installedAppsLoadedRef = useRef(false);
  installedAppsLoadedRef.current = installedAppsLoaded;
  const resolvedMetaAttemptedRef = useRef<Set<string>>(new Set());
  const installedPkgSetRef = useRef<Set<string>>(new Set());
  const lastNativeSnapshotRef = useRef<string>('');

  const todayIso = getTodayIsoDate();
  const nativeAvailable = Platform.OS === 'android' && isBlockerEngineNativeAvailable();

  const refreshInstalledApps = useCallback(async () => {
    if (!nativeAvailable) return;
    setRefreshingApps(true);
    try {
      // Load labels immediately first if icons aren't loaded yet, then load full icons
      if (!installedAppsLoadedRef.current) {
        const fastApps = await getNativeInstalledApps(false);
        if (fastApps.length > 0) {
          const fastMerged: InstalledAppInfo[] = fastApps.map((item) => {
            const meta = lookupCatalogAppMeta(item.packageName, item.appName);
            return {
              packageName: item.packageName,
              appName: item.appName || meta.appName,
              iconName: meta.iconName,
              color: meta.color,
              categoryLabel: meta.categoryLabel,
              iconUri: null,
            };
          });
          installedPkgSetRef.current = new Set(fastMerged.map((a) => a.packageName));
          setInstalledApps(fastMerged);
          setInstalledAppsLoaded(true);
        }
      }

      const nativeApps = await getNativeInstalledApps(true);
      if (nativeApps.length > 0) {
        const merged: InstalledAppInfo[] = nativeApps.map((item) => {
          const meta = lookupCatalogAppMeta(item.packageName, item.appName);
          return {
            packageName: item.packageName,
            appName: item.appName || meta.appName,
            iconName: meta.iconName,
            color: meta.color,
            categoryLabel: meta.categoryLabel,
            iconUri: item.iconUri ?? null,
          };
        });
        installedPkgSetRef.current = new Set(merged.map((a) => a.packageName));
        setInstalledApps(merged);
        setInstalledAppsLoaded(true);
      }
    } catch {
      // keep existing catalog on transient native failure
    } finally {
      setRefreshingApps(false);
    }
  }, [nativeAvailable]);

  // Load persisted state + installed device apps
  useEffect(() => {
    let mounted = true;
    Promise.all([loadBlockerState(), loadQuickFocusSession()]).then(
      ([loadedState, loadedQuickFocus]) => {
        if (!mounted) return;
        setState(loadedState);
        setQuickFocus(loadedQuickFocus);
        setLoading(false);
      },
    );

    if (nativeAvailable) {
      void refreshInstalledApps();
    }

    return () => {
      mounted = false;
    };
  }, [nativeAvailable, refreshInstalledApps]);

  const persistState = useCallback((updater: (prev: BlockerState) => BlockerState) => {
    setState((prev) => {
      const next = updater(prev);
      void saveBlockerState(next);
      return next;
    });
  }, []);

  // Reconcile runtime usage snapshot from native Kotlin engine
  const syncFromNativeRuntime = useCallback(async () => {
    if (!nativeAvailable) return;
    try {
      const raw = await getNativeTodayRuntimeSnapshot();
      if (!raw || raw === lastNativeSnapshotRef.current) return;
      lastNativeSnapshotRef.current = raw;
      const parsed = JSON.parse(raw) as {
        date?: string;
        usageSeconds?: Record<string, number>;
        openCounts?: Record<string, number>;
        cooldownUntil?: Record<string, number>;
        extensionMinutes?: Record<string, number>;
        shortBlocked?: Record<string, number>;
        shortSeconds?: Record<string, number>;
        websiteBlocked?: Record<string, number>;
        featureBlocked?: Record<string, number>;
        appBlocked?: Record<string, number>;
        interventions?: number;
      };
      const dateKey = parsed.date || getTodayIsoDate();

      // Resolve real app names & icons for any usage packages not present in launcher list
      const usagePkgs = Object.keys(parsed.usageSeconds ?? {});
      const missingPkgs = usagePkgs.filter(
        (pkg) =>
          !installedPkgSetRef.current.has(pkg) &&
          !resolvedMetaAttemptedRef.current.has(pkg),
      );
      if (missingPkgs.length > 0) {
        for (const p of missingPkgs) {
          resolvedMetaAttemptedRef.current.add(p);
        }
        void resolveNativePackagesMeta(missingPkgs)
          .then((resolvedList) => {
            if (resolvedList.length === 0) return;
            setExtraResolvedApps((prev) => {
              const next = { ...prev };
              for (const item of resolvedList) {
                const meta = lookupCatalogAppMeta(item.packageName, item.appName);
                next[item.packageName] = {
                  packageName: item.packageName,
                  appName: item.appName || meta.appName,
                  iconName: meta.iconName,
                  color: meta.color,
                  categoryLabel: meta.categoryLabel,
                  iconUri: item.iconUri ?? null,
                };
              }
              return next;
            });
          })
          .catch(() => {});
      }

      persistState((prev) => {
        const budgetSnapshot = computeTotalDailyBudgetMinutes(prev.appRules, prev.groups);
        const existing = prev.dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budgetSnapshot);

        const nextLog: DailyFocusLog = {
          ...existing,
          date: dateKey,
          usageSecondsByPkg: {
            ...existing.usageSecondsByPkg,
            ...(parsed.usageSeconds ?? {}),
          },
          opensByPkg: {
            ...existing.opensByPkg,
            ...(parsed.openCounts ?? {}),
          },
          cooldownUntilByPkg: {
            ...(existing.cooldownUntilByPkg ?? {}),
            ...(parsed.cooldownUntil ?? {}),
          },
          extensionMinutesByPkg: {
            ...existing.extensionMinutesByPkg,
            ...(parsed.extensionMinutes ?? {}),
          },
          shortBlockedByPlatform: {
            ...existing.shortBlockedByPlatform,
            ...(parsed.shortBlocked ?? {}),
          },
          shortSecondsByPlatform: {
            ...existing.shortSecondsByPlatform,
            ...(parsed.shortSeconds ?? {}),
          },
          websiteBlockedByPattern: {
            ...(existing.websiteBlockedByPattern ?? {}),
            ...(parsed.websiteBlocked ?? {}),
          },
          featureBlockedById: {
            ...(existing.featureBlockedById ?? {}),
            ...(parsed.featureBlocked ?? {}),
          },
          appBlockedByPkg: {
            ...(existing.appBlockedByPkg ?? {}),
            ...(parsed.appBlocked ?? {}),
          },
          interventionsCount: Math.max(
            existing.interventionsCount,
            typeof parsed.interventions === 'number' ? parsed.interventions : 0,
          ),
          budgetMinutesSnapshot: budgetSnapshot,
        };

        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: nextLog,
          },
        };
      });
    } catch {
      // ignore malformed snapshot
    }
  }, [nativeAvailable, persistState]);

  useEffect(() => {
    if (loading || !nativeAvailable) return;
    void syncFromNativeRuntime();

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncFromNativeRuntime();
        void refreshInstalledApps();
      }
    });

    const engineSub = addEngineEventListener(() => {
      void syncFromNativeRuntime();
    });

    const pollInterval = setInterval(() => {
      if (AppState.currentState === 'active') {
        void syncFromNativeRuntime();
      }
    }, 6000);

    return () => {
      appSub.remove();
      engineSub?.remove();
      clearInterval(pollInterval);
    };
  }, [loading, nativeAvailable, syncFromNativeRuntime, refreshInstalledApps]);

  const pauseRemainingMs =
    state.pausedUntilMs && state.pausedUntilMs > nowMs
      ? state.pausedUntilMs - nowMs
      : 0;
  const pauseDurationMinutes =
    pauseRemainingMs > 0 ? (state.pausedDurationMinutes ?? 0) : 0;
  const isShieldPaused = !state.masterEnabled || pauseRemainingMs > 0;

  // Live ticker for active Quick Focus or Timed Mode Pause countdown
  useEffect(() => {
    const timedPauseActive = Boolean(state.pausedUntilMs && state.pausedUntilMs > 0);
    if (!quickFocus.active && !timedPauseActive) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);

      if (stateRef.current.pausedUntilMs && stateRef.current.pausedUntilMs > 0 && current >= stateRef.current.pausedUntilMs) {
        persistState((prev) => {
          const until = prev.pausedUntilMs ?? current;
          const started = prev.pausedStartedAtMs ?? 0;
          const elapsedMin =
            started > 0
              ? Math.max(1, Math.round((until - started) / 60_000))
              : (prev.pausedDurationMinutes ?? 0);
          const dateKey = getIsoDateFromTimestamp(started > 0 ? started : until);
          const budget = computeTotalDailyBudgetMinutes(prev.appRules, prev.groups);
          const curLog = prev.dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budget);

          return {
            ...prev,
            masterEnabled: true,
            pausedUntilMs: 0,
            pausedDurationMinutes: 0,
            pausedStartedAtMs: 0,
            dailyLogs:
              elapsedMin > 0
                ? {
                    ...prev.dailyLogs,
                    [dateKey]: {
                      ...curLog,
                      pauseMinutes: (curLog.pauseMinutes ?? 0) + elapsedMin,
                    },
                  }
                : prev.dailyLogs,
          };
        });
      }

      if (quickFocus.active && current >= quickFocus.endsAtMs) {
        const completedMinutes = quickFocus.durationMinutes;
        const empty = EMPTY_QUICK_FOCUS;
        setQuickFocus(empty);
        void saveQuickFocusSession(empty);

        const dateKey = getTodayIsoDate();
        persistState((prev) => {
          const budget = computeTotalDailyBudgetMinutes(prev.appRules, prev.groups);
          const curLog = prev.dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budget);
          return {
            ...prev,
            dailyLogs: {
              ...prev.dailyLogs,
              [dateKey]: {
                ...curLog,
                focusSessionsCompleted: curLog.focusSessionsCompleted + 1,
                focusSessionMinutes: curLog.focusSessionMinutes + completedMinutes,
              },
            },
          };
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [quickFocus, state.pausedUntilMs, persistState]);

  const allKnownApps = useMemo(() => {
    const extras = Object.values(extraResolvedApps);
    if (extras.length === 0) return installedApps;
    const seen = new Set(installedApps.map((a) => a.packageName));
    const combined = [...installedApps];
    for (const item of extras) {
      if (!seen.has(item.packageName)) {
        combined.push(item);
      }
    }
    return combined;
  }, [installedApps, extraResolvedApps]);

  const installedAppMap = useMemo(
    () => new Map(allKnownApps.map((app) => [app.packageName, app])),
    [allKnownApps],
  );

  const visibleShortFeedPlatforms: ShortFeedPlatformMeta[] = useMemo(() => {
    const filterByInstalled = nativeAvailable && installedAppsLoaded;
    return SHORT_FEED_PLATFORMS.reduce<ShortFeedPlatformMeta[]>((acc, meta) => {
      const matchedPkg = meta.packages.find((pkg) => installedAppMap.has(pkg));
      if (filterByInstalled && !matchedPkg) {
        return acc;
      }
      const matchedApp = matchedPkg ? installedAppMap.get(matchedPkg) : undefined;
      acc.push({
        ...meta,
        iconUri: matchedApp?.iconUri ?? null,
      });
      return acc;
    }, []);
  }, [nativeAvailable, installedAppsLoaded, installedAppMap]);

  const visibleAppRules: AppLimitRule[] = useMemo(() => {
    const filterByInstalled = nativeAvailable && installedAppsLoaded;
    const tiktokMeta = SHORT_FEED_PLATFORMS.find((p) => p.id === 'tiktok');

    return state.appRules.reduce<AppLimitRule[]>((acc, rule) => {
      let resolvedPkg = rule.packageName;
      let installed = installedAppMap.get(resolvedPkg);

      // Remap starter TikTok rule if user's region uses global/lite TikTok package
      if (!installed && filterByInstalled && rule.id === 'rule-tiktok' && tiktokMeta) {
        const altPkg = tiktokMeta.packages.find((p) => installedAppMap.has(p));
        if (altPkg) {
          resolvedPkg = altPkg;
          installed = installedAppMap.get(altPkg);
        }
      }

      if (filterByInstalled && !installed) {
        return acc;
      }

      acc.push(
        installed
          ? {
              ...rule,
              packageName: resolvedPkg,
              appName: installed.appName || rule.appName,
              iconUri: installed.iconUri ?? rule.iconUri ?? null,
            }
          : rule,
      );
      return acc;
    }, []);
  }, [nativeAvailable, installedAppsLoaded, installedAppMap, state.appRules]);

  const visibleGroups: AppLimitGroup[] = useMemo(() => {
    const filterByInstalled = nativeAvailable && installedAppsLoaded;
    const tiktokMeta = SHORT_FEED_PLATFORMS.find((p) => p.id === 'tiktok');

    return state.groups.map((grp) => {
      let nextPkgs = grp.packageNames;
      if (filterByInstalled && tiktokMeta) {
        const defaultTtPkg = 'com.ss.android.ugc.trill';
        if (nextPkgs.includes(defaultTtPkg) && !installedAppMap.has(defaultTtPkg)) {
          const altTtPkg = tiktokMeta.packages.find((p) => installedAppMap.has(p));
          if (altTtPkg) {
            nextPkgs = nextPkgs.map((p) => (p === defaultTtPkg ? altTtPkg : p));
          }
        }
        if (grp.id === 'group-social') {
          nextPkgs = nextPkgs.filter((p) => installedAppMap.has(p));
        }
      }
      return nextPkgs === grp.packageNames ? grp : { ...grp, packageNames: nextPkgs };
    });
  }, [nativeAvailable, installedAppsLoaded, installedAppMap, state.groups]);

  const totalBudgetMinutes = useMemo(
    () => computeTotalDailyBudgetMinutes(visibleAppRules, visibleGroups),
    [visibleAppRules, visibleGroups],
  );

  const todayLog = useMemo(
    () => state.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, totalBudgetMinutes),
    [state.dailyLogs, todayIso, totalBudgetMinutes],
  );

  const usedTrackedSecondsToday = useMemo(
    () => computeTrackedUsageSeconds(todayLog, visibleAppRules, visibleGroups),
    [todayLog, visibleAppRules, visibleGroups],
  );

  const usedMinutesToday = Math.floor(usedTrackedSecondsToday / 60);
  const remainingBudgetMinutes = Math.max(0, totalBudgetMinutes - usedMinutesToday);
  const shortsBlockedToday = useMemo(() => countShortBlocksForLog(todayLog), [todayLog]);
  const websitesBlockedToday = useMemo(() => countWebsiteBlocksForLog(todayLog), [todayLog]);
  const appsBlockedToday = useMemo(() => countAppBlocksForLog(todayLog), [todayLog]);

  const streakDays = useMemo(
    () => calculateFocusStreak(state.dailyLogs, todayIso, totalBudgetMinutes),
    [state.dailyLogs, todayIso, totalBudgetMinutes],
  );

  // Sync configuration down to Native Kotlin Engine whenever rules, theme, strictness, or quick focus change
  useEffect(() => {
    if (loading || !nativeAvailable) return;

    const statusPreviewTitle = formatFocusStatusTitle(notificationSettings.statusTemplate, {
      remainingBudgetMinutes,
      usedMinutesToday,
      shortsBlockedToday,
      streakDays,
      masterEnabled: !isShieldPaused,
      quickFocusActive: !isShieldPaused && quickFocus.active && quickFocus.endsAtMs > Date.now(),
      accentColor,
    });

    const nativePayload = {
      masterEnabled: state.masterEnabled,
      pausedUntilMs: state.pausedUntilMs ?? 0,
      strictnessLevel,
      themeMode: activeTheme,
      accentColor,
      gentleReminderEnabled: notificationSettings.gentleReminderEnabled,
      uninstallProtectionEnabled,
      adultContentBlockEnabled: Boolean(state.adultContentBlockEnabled),
      quickFocusUntilMs: quickFocus.active ? quickFocus.endsAtMs : 0,
      quickFocusTitle: quickFocus.title,
      quickFocusStrict: quickFocus.strict,
      quickFocusPackages: quickFocus.targetPackages,
      appRules: visibleAppRules,
      groups: visibleGroups,
      shortFeedRules: state.shortFeedRules,
      instagramFeatures: state.instagramFeatures,
      facebookFeatures: state.facebookFeatures,
      tiktokFeatures: state.tiktokFeatures,
      websiteRules: state.websiteRules,
      schedules: state.schedules,
      focusNotificationEnabled: notificationSettings.ongoingStatusEnabled,
      focusNotificationTitle: statusPreviewTitle,
      focusNotificationButton: quickFocus.active ? 'Fokus Aktif' : '+ Fokus',
    };

    void syncNativeEngineConfig(JSON.stringify(nativePayload)).catch(() => {});
  }, [
    loading,
    nativeAvailable,
    state,
    visibleAppRules,
    visibleGroups,
    visibleShortFeedPlatforms,
    quickFocus,
    activeTheme,
    accentColor,
    strictnessLevel,
    uninstallProtectionEnabled,
    notificationSettings,
    remainingBudgetMinutes,
    usedMinutesToday,
    shortsBlockedToday,
    streakDays,
  ]);

  const finalizeAndResumeState = (prev: BlockerState, now: number): BlockerState => {
    const started = prev.pausedStartedAtMs ?? 0;
    const endTs =
      prev.pausedUntilMs && prev.pausedUntilMs > 0
        ? Math.min(now, prev.pausedUntilMs)
        : now;
    const elapsedMin =
      started > 0 ? Math.max(1, Math.round((endTs - started) / 60_000)) : 0;

    if (elapsedMin <= 0) {
      return {
        ...prev,
        masterEnabled: true,
        pausedUntilMs: 0,
        pausedDurationMinutes: 0,
        pausedStartedAtMs: 0,
      };
    }

    const dateKey = getIsoDateFromTimestamp(started);
    const budget = computeTotalDailyBudgetMinutes(prev.appRules, prev.groups);
    const curLog = prev.dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budget);
    return {
      ...prev,
      masterEnabled: true,
      pausedUntilMs: 0,
      pausedDurationMinutes: 0,
      pausedStartedAtMs: 0,
      dailyLogs: {
        ...prev.dailyLogs,
        [dateKey]: {
          ...curLog,
          pauseMinutes: (curLog.pauseMinutes ?? 0) + elapsedMin,
        },
      },
    };
  };

  // Actions
  const toggleMasterShield = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    persistState((prev) => {
      const currentlyPaused =
        !prev.masterEnabled || Boolean(prev.pausedUntilMs && prev.pausedUntilMs > now);
      if (currentlyPaused) {
        return finalizeAndResumeState(prev, now);
      }
      const dateKey = getIsoDateFromTimestamp(now);
      const budget = computeTotalDailyBudgetMinutes(prev.appRules, prev.groups);
      const curLog = prev.dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budget);
      return {
        ...prev,
        masterEnabled: false,
        pausedUntilMs: 0,
        pausedDurationMinutes: 0,
        pausedStartedAtMs: now,
        dailyLogs: {
          ...prev.dailyLogs,
          [dateKey]: {
            ...curLog,
            pauseCount: (curLog.pauseCount ?? 0) + 1,
          },
        },
      };
    });
  }, [persistState]);

  const pauseShield = useCallback(
    (durationMinutes: number | null) => {
      const now = Date.now();
      setNowMs(now);
      const dateKey = getIsoDateFromTimestamp(now);

      persistState((prev) => {
        const budget = computeTotalDailyBudgetMinutes(prev.appRules, prev.groups);
        const curLog = prev.dailyLogs[dateKey] ?? createEmptyDailyLog(dateKey, budget);
        const nextDailyLogs = {
          ...prev.dailyLogs,
          [dateKey]: {
            ...curLog,
            pauseCount: (curLog.pauseCount ?? 0) + 1,
          },
        };

        if (durationMinutes === null) {
          return {
            ...prev,
            masterEnabled: false,
            pausedUntilMs: 0,
            pausedDurationMinutes: 0,
            pausedStartedAtMs: now,
            dailyLogs: nextDailyLogs,
          };
        }

        const safeMinutes = Math.max(1, durationMinutes);
        return {
          ...prev,
          masterEnabled: true,
          pausedUntilMs: now + safeMinutes * 60_000,
          pausedDurationMinutes: safeMinutes,
          pausedStartedAtMs: now,
          dailyLogs: nextDailyLogs,
        };
      });
    },
    [persistState],
  );

  const resumeShield = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    persistState((prev) => finalizeAndResumeState(prev, now));
  }, [persistState]);

  const upsertAppRule = useCallback(
    (input: NewAppLimitRuleInput, editingId?: string) => {
      persistState((prev) => {
        const existingIndex = prev.appRules.findIndex(
          (r) => r.id === editingId || r.packageName === input.packageName,
        );
        const nextRules = [...prev.appRules];
        if (existingIndex >= 0) {
          const current = nextRules[existingIndex];
          nextRules[existingIndex] = {
            ...current,
            packageName: input.packageName,
            appName: input.appName,
            iconName: input.iconName,
            color: input.color,
            iconUri: input.iconUri ?? current.iconUri ?? null,
            alwaysBlocked: Boolean(input.alwaysBlocked),
            promptOnOpen: Boolean(input.promptOnOpen),
            dailyLimitMinutes: input.dailyLimitMinutes,
            sessionLimitMinutes: input.sessionLimitMinutes,
            cooldownMinutes: input.cooldownMinutes,
            openLimitPerDay: input.openLimitPerDay,
            groupId: input.groupId,
            isActive: input.isActive ?? current.isActive,
          };
        } else {
          nextRules.unshift({
            id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            packageName: input.packageName,
            appName: input.appName,
            iconName: input.iconName,
            color: input.color,
            iconUri: input.iconUri ?? null,
            alwaysBlocked: Boolean(input.alwaysBlocked),
            promptOnOpen: Boolean(input.promptOnOpen),
            dailyLimitMinutes: input.dailyLimitMinutes,
            sessionLimitMinutes: input.sessionLimitMinutes,
            cooldownMinutes: input.cooldownMinutes,
            openLimitPerDay: input.openLimitPerDay,
            groupId: input.groupId,
            isActive: input.isActive ?? true,
            createdAt: Date.now(),
          });
        }

        const nextBudget = computeTotalDailyBudgetMinutes(nextRules, prev.groups);
        const curToday = prev.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, nextBudget);
        return {
          ...prev,
          appRules: nextRules,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayIso]: {
              ...curToday,
              budgetMinutesSnapshot: nextBudget,
            },
          },
        };
      });
    },
    [persistState, todayIso],
  );

  const toggleAppRule = useCallback(
    (ruleId: string) => {
      persistState((prev) => {
        const nextRules = prev.appRules.map((r) =>
          r.id === ruleId ? { ...r, isActive: !r.isActive } : r,
        );
        const nextBudget = computeTotalDailyBudgetMinutes(nextRules, prev.groups);
        const curToday = prev.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, nextBudget);
        return {
          ...prev,
          appRules: nextRules,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayIso]: {
              ...curToday,
              budgetMinutesSnapshot: nextBudget,
            },
          },
        };
      });
    },
    [persistState, todayIso],
  );

  const deleteAppRule = useCallback(
    (ruleId: string) => {
      persistState((prev) => {
        const nextRules = prev.appRules.filter((r) => r.id !== ruleId);
        const nextBudget = computeTotalDailyBudgetMinutes(nextRules, prev.groups);
        const curToday = prev.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, nextBudget);
        return {
          ...prev,
          appRules: nextRules,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayIso]: {
              ...curToday,
              budgetMinutesSnapshot: nextBudget,
            },
          },
        };
      });
    },
    [persistState, todayIso],
  );

  const restoreAppRule = useCallback(
    (rule: AppLimitRule) => {
      persistState((prev) => {
        if (prev.appRules.some((r) => r.id === rule.id)) return prev;
        const nextRules = [rule, ...prev.appRules];
        return {
          ...prev,
          appRules: nextRules,
        };
      });
    },
    [persistState],
  );

  const updateShortFeedRule = useCallback(
    (
      platformId: ShortFeedPlatformId,
      patch: Partial<{ enabled: boolean; mode: ShortFeedMode; allowanceMinutes: number }>,
    ) => {
      persistState((prev) => ({
        ...prev,
        shortFeedRules: prev.shortFeedRules.map((item) =>
          item.platformId === platformId ? { ...item, ...patch } : item,
        ),
      }));
    },
    [persistState],
  );

  const setAppCategoryOverride = useCallback(
    (packageName: string, override: AppCategoryOverride | null) => {
      persistState((prev) => {
        const current = { ...(prev.appCategoryOverrides ?? {}) };
        if (override === null) {
          delete current[packageName];
        } else {
          current[packageName] = override;
        }
        return {
          ...prev,
          appCategoryOverrides: current,
        };
      });
    },
    [persistState],
  );

  const toggleInstagramFeature = useCallback(
    (key: keyof InstagramFeatureShields) => {
      persistState((prev) => ({
        ...prev,
        instagramFeatures: {
          ...prev.instagramFeatures,
          [key]: !prev.instagramFeatures[key],
        },
      }));
    },
    [persistState],
  );

  const toggleFacebookFeature = useCallback(
    (key: keyof FacebookFeatureShields) => {
      persistState((prev) => ({
        ...prev,
        facebookFeatures: {
          ...prev.facebookFeatures,
          [key]: !prev.facebookFeatures[key],
        },
      }));
    },
    [persistState],
  );

  const toggleTikTokFeature = useCallback(
    (key: keyof TikTokFeatureShields) => {
      persistState((prev) => ({
        ...prev,
        tiktokFeatures: {
          ...prev.tiktokFeatures,
          [key]: !prev.tiktokFeatures[key],
        },
      }));
    },
    [persistState],
  );

  const toggleAdultContentBlock = useCallback(() => {
    persistState((prev) => ({
      ...prev,
      adultContentBlockEnabled: !prev.adultContentBlockEnabled,
    }));
  }, [persistState]);

  const upsertWebsiteRule = useCallback(
    (input: NewWebsiteRuleInput, editingId?: string) => {
      const resolvedMatchType =
        input.matchType ?? (input.pattern.includes('/') ? 'starting' : 'domain');
      const noScheme = input.pattern
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/^(www\.|m\.|mobile\.)/, '')
        .replace(/#.*$/, '');

      let normalizedPattern = noScheme.replace(/\/+$/, '');
      if (resolvedMatchType === 'domain') {
        normalizedPattern = noScheme
          .split('/')[0]
          .split('?')[0]
          .replace(/:\d+$/, '')
          .replace(/\.+$/, '');
      } else {
        const qIdx = noScheme.indexOf('?');
        if (qIdx >= 0) {
          normalizedPattern = `${noScheme.slice(0, qIdx).replace(/\/+$/, '')}${noScheme.slice(qIdx)}`;
        }
      }

      if (!normalizedPattern) return;

      persistState((prev) => {
        const existingIdx = prev.websiteRules.findIndex(
          (w) =>
            w.id === editingId ||
            (w.pattern === normalizedPattern && (w.matchType ?? 'domain') === resolvedMatchType),
        );
        const nextRules = [...prev.websiteRules];
        if (existingIdx >= 0) {
          const cur = nextRules[existingIdx];
          nextRules[existingIdx] = {
            ...cur,
            pattern: normalizedPattern,
            label: input.label.trim() || normalizedPattern,
            matchType: resolvedMatchType,
            scheduleOnly: input.scheduleOnly,
            isActive: input.isActive ?? cur.isActive,
          };
        } else {
          const created: WebsiteRule = {
            id: `web-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            pattern: normalizedPattern,
            label: input.label.trim() || normalizedPattern,
            matchType: resolvedMatchType,
            scheduleOnly: input.scheduleOnly,
            isActive: input.isActive ?? true,
            createdAt: Date.now(),
          };
          nextRules.unshift(created);
        }
        return {
          ...prev,
          websiteRules: nextRules,
        };
      });
    },
    [persistState],
  );

  const toggleWebsiteRule = useCallback(
    (ruleId: string) => {
      persistState((prev) => ({
        ...prev,
        websiteRules: prev.websiteRules.map((w) =>
          w.id === ruleId ? { ...w, isActive: !w.isActive } : w,
        ),
      }));
    },
    [persistState],
  );

  const deleteWebsiteRule = useCallback(
    (ruleId: string) => {
      persistState((prev) => ({
        ...prev,
        websiteRules: prev.websiteRules.filter((w) => w.id !== ruleId),
      }));
    },
    [persistState],
  );

  const upsertSchedule = useCallback(
    (input: NewFocusScheduleInput, editingId?: string) => {
      persistState((prev) => {
        if (editingId) {
          return {
            ...prev,
            schedules: prev.schedules.map((s) =>
              s.id === editingId
                ? {
                    ...s,
                    ...input,
                    isActive: input.isActive ?? s.isActive,
                  }
                : s,
            ),
          };
        }
        const created: FocusSchedule = {
          id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: input.title,
          iconName: input.iconName,
          daysOfWeek: input.daysOfWeek,
          startMinuteOfDay: input.startMinuteOfDay,
          endMinuteOfDay: input.endMinuteOfDay,
          blockShortFeeds: input.blockShortFeeds,
          blockAllApps: input.blockAllApps,
          targetPackages: input.targetPackages,
          targetWebsites: input.targetWebsites ?? [],
          isActive: input.isActive ?? true,
        };
        return {
          ...prev,
          schedules: [created, ...prev.schedules],
        };
      });
    },
    [persistState],
  );

  const syncAppSchedules = useCallback(
    (
      packageName: string,
      selectedScheduleIds: string[],
      newScheduleInput?: NewFocusScheduleInput,
    ) => {
      persistState((prev) => {
        const selectedSet = new Set(selectedScheduleIds);
        const updatedSchedules = prev.schedules.map((s) => {
          // Leave "all monitored apps" schedules untouched
          if (s.targetPackages.length === 0) return s;
          const currentlyIncluded = s.targetPackages.includes(packageName);
          const shouldInclude = selectedSet.has(s.id);
          if (currentlyIncluded === shouldInclude) {
            return shouldInclude && !s.isActive ? { ...s, isActive: true } : s;
          }
          const nextPkgs = shouldInclude
            ? [...s.targetPackages, packageName]
            : s.targetPackages.filter((p) => p !== packageName);
          return {
            ...s,
            targetPackages: nextPkgs,
            isActive: shouldInclude ? true : s.isActive,
          };
        });

        if (newScheduleInput) {
          const created: FocusSchedule = {
            id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: newScheduleInput.title,
            iconName: newScheduleInput.iconName,
            daysOfWeek: newScheduleInput.daysOfWeek,
            startMinuteOfDay: newScheduleInput.startMinuteOfDay,
            endMinuteOfDay: newScheduleInput.endMinuteOfDay,
            blockShortFeeds: newScheduleInput.blockShortFeeds,
            targetPackages:
              newScheduleInput.targetPackages.length > 0
                ? newScheduleInput.targetPackages
                : [packageName],
            isActive: newScheduleInput.isActive ?? true,
          };
          updatedSchedules.unshift(created);
        }

        return {
          ...prev,
          schedules: updatedSchedules,
        };
      });
    },
    [persistState],
  );

  const toggleSchedule = useCallback(
    (scheduleId: string) => {
      persistState((prev) => ({
        ...prev,
        schedules: prev.schedules.map((s) =>
          s.id === scheduleId ? { ...s, isActive: !s.isActive } : s,
        ),
      }));
    },
    [persistState],
  );

  const deleteSchedule = useCallback(
    (scheduleId: string) => {
      persistState((prev) => ({
        ...prev,
        schedules: prev.schedules.filter((s) => s.id !== scheduleId),
      }));
    },
    [persistState],
  );

  const upsertGroup = useCallback(
    (group: Omit<AppLimitGroup, 'id'>, editingId?: string) => {
      persistState((prev) => {
        const nextGroups = editingId
          ? prev.groups.map((g) => (g.id === editingId ? { ...group, id: editingId } : g))
          : [
              {
                ...group,
                id: `group-${Date.now()}`,
              },
              ...prev.groups,
            ];
        const nextBudget = computeTotalDailyBudgetMinutes(prev.appRules, nextGroups);
        const curToday = prev.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, nextBudget);
        return {
          ...prev,
          groups: nextGroups,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayIso]: {
              ...curToday,
              budgetMinutesSnapshot: nextBudget,
            },
          },
        };
      });
    },
    [persistState, todayIso],
  );

  const toggleGroup = useCallback(
    (groupId: string) => {
      persistState((prev) => {
        const nextGroups = prev.groups.map((g) =>
          g.id === groupId ? { ...g, isActive: !g.isActive } : g,
        );
        const nextBudget = computeTotalDailyBudgetMinutes(prev.appRules, nextGroups);
        const curToday = prev.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, nextBudget);
        return {
          ...prev,
          groups: nextGroups,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayIso]: {
              ...curToday,
              budgetMinutesSnapshot: nextBudget,
            },
          },
        };
      });
    },
    [persistState, todayIso],
  );

  const deleteGroup = useCallback(
    (groupId: string) => {
      persistState((prev) => {
        const nextGroups = prev.groups.filter((g) => g.id !== groupId);
        const nextBudget = computeTotalDailyBudgetMinutes(prev.appRules, nextGroups);
        const curToday = prev.dailyLogs[todayIso] ?? createEmptyDailyLog(todayIso, nextBudget);
        return {
          ...prev,
          groups: nextGroups,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayIso]: {
              ...curToday,
              budgetMinutesSnapshot: nextBudget,
            },
          },
        };
      });
    },
    [persistState, todayIso],
  );

  const startQuickFocus = useCallback(
    (durationMinutes: number, title: string, strict: boolean, targetPackages: string[] = []) => {
      const start = Date.now();
      const session: QuickFocusSession = {
        active: true,
        title: title.trim() || 'Sesi Fokus Instan',
        durationMinutes,
        startedAtMs: start,
        endsAtMs: start + durationMinutes * 60_000,
        strict,
        targetPackages,
      };
      setNowMs(start);
      setQuickFocus(session);
      void saveQuickFocusSession(session);
    },
    [],
  );

  const stopQuickFocus = useCallback(() => {
    setQuickFocus(EMPTY_QUICK_FOCUS);
    void saveQuickFocusSession(EMPTY_QUICK_FOCUS);
  }, []);

  const replaceBlockerState = useCallback((nextState: BlockerState) => {
    setState(nextState);
    void saveBlockerState(nextState);
  }, []);

  const resetAllBlockerData = useCallback(() => {
    const fresh = createDefaultBlockerState();
    setState(fresh);
    setQuickFocus(EMPTY_QUICK_FOCUS);
    void saveBlockerState(fresh);
    void saveQuickFocusSession(EMPTY_QUICK_FOCUS);
  }, []);

  const quickFocusRemainingMs = quickFocus.active
    ? Math.max(0, quickFocus.endsAtMs - nowMs)
    : 0;

  return {
    loading,
    todayIso,
    state,
    visibleAppRules,
    visibleGroups,
    visibleShortFeedPlatforms,
    todayLog,
    installedApps,
    allKnownApps,
    installedAppsLoaded,
    refreshingApps,
    refreshInstalledApps,
    quickFocus,
    quickFocusRemainingMs,
    isShieldPaused,
    pauseRemainingMs,
    pauseDurationMinutes,
    totalBudgetMinutes,
    usedTrackedSecondsToday,
    usedMinutesToday,
    remainingBudgetMinutes,
    appsBlockedToday,
    websitesBlockedToday,
    shortsBlockedToday,
    streakDays,
    toggleMasterShield,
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
    replaceBlockerState,
    resetAllBlockerData,
    syncFromNativeRuntime,
  };
}
