import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import {
  DEFAULT_FACEBOOK_FEATURES,
  DEFAULT_INSTAGRAM_FEATURES,
  DEFAULT_SHORT_FEED_RULES,
  DEFAULT_TIKTOK_FEATURES,
} from '../constants/defaults';
import { AccentPaletteId, ActiveTheme, isValidAccentPaletteId } from '../constants/theme';
import {
  AppLimitGroup,
  AppLimitRule,
  BlockerState,
  DailyFocusLog,
  FocusSchedule,
  ShortFeedRule,
} from '../types/blocker';
import { StrictnessLevel } from './commitmentLock';
import { normalizeLegacyIconName } from './storage';

export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_APP_ID = 'app-blocker';

export interface BackupPreferences {
  theme?: ActiveTheme;
  accent?: AccentPaletteId;
  strictnessLevel?: StrictnessLevel;
}

export interface BackupPayload {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  exportedAt: string;
  data: BlockerState;
  preferences: BackupPreferences;
}

export type ParseBackupResult =
  | { ok: true; payload: BackupPayload }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidAppRule(value: unknown): value is AppLimitRule {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.packageName === 'string' &&
    value.packageName.trim().length > 0 &&
    typeof value.appName === 'string' &&
    value.appName.trim().length > 0 &&
    typeof value.dailyLimitMinutes === 'number' &&
    Number.isFinite(value.dailyLimitMinutes)
  );
}

function isValidGroup(value: unknown): value is AppLimitGroup {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    Array.isArray(value.packageNames) &&
    typeof value.dailyLimitMinutes === 'number'
  );
}

function isValidSchedule(value: unknown): value is FocusSchedule {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    Array.isArray(value.daysOfWeek) &&
    typeof value.startMinuteOfDay === 'number' &&
    typeof value.endMinuteOfDay === 'number'
  );
}

export function buildBackupJson(state: BlockerState, preferences: BackupPreferences): string {
  const payload: BackupPayload = {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: state,
    preferences,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackup(rawJson: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File tidak berisi format JSON yang valid.' };
  }

  if (!isRecord(parsed) || parsed.app !== BACKUP_APP_ID || !isRecord(parsed.data)) {
    return { ok: false, error: 'File ini bukan backup resmi App Blocker.' };
  }

  const rawData = parsed.data;
  if (!Array.isArray(rawData.appRules) || !Array.isArray(rawData.shortFeedRules)) {
    return { ok: false, error: 'Struktur aturan di dalam file backup tidak lengkap.' };
  }

  const appRules: AppLimitRule[] = rawData.appRules.filter(isValidAppRule).map((rule) => {
    const pkg = rule.packageName.trim();
    const rawIcon = typeof rule.iconName === 'string' && rule.iconName ? rule.iconName : 'apps-outline';
    return {
      id: rule.id,
      packageName: pkg,
      appName: rule.appName.trim(),
      iconName: normalizeLegacyIconName(pkg, rawIcon),
      color: typeof rule.color === 'string' && rule.color ? rule.color : '#0F766E',
      iconUri: typeof rule.iconUri === 'string' ? rule.iconUri : null,
      alwaysBlocked: Boolean(rule.alwaysBlocked),
      promptOnOpen: Boolean(rule.promptOnOpen),
      dailyLimitMinutes: Math.max(0, Math.round(rule.dailyLimitMinutes)),
      sessionLimitMinutes:
        typeof rule.sessionLimitMinutes === 'number' ? Math.max(0, Math.round(rule.sessionLimitMinutes)) : 0,
      cooldownMinutes:
        typeof rule.cooldownMinutes === 'number' ? Math.max(0, Math.round(rule.cooldownMinutes)) : 0,
      openLimitPerDay:
        typeof rule.openLimitPerDay === 'number' ? Math.max(0, Math.round(rule.openLimitPerDay)) : 0,
      groupId: typeof rule.groupId === 'string' && rule.groupId ? rule.groupId : undefined,
      isActive: typeof rule.isActive === 'boolean' ? rule.isActive : true,
      createdAt: typeof rule.createdAt === 'number' ? rule.createdAt : Date.now(),
    };
  });

  const groups: AppLimitGroup[] = Array.isArray(rawData.groups)
    ? rawData.groups.filter(isValidGroup).map((g) => ({
        id: g.id,
        name: g.name.trim(),
        iconName: typeof g.iconName === 'string' ? g.iconName : 'layers-outline',
        color: typeof g.color === 'string' ? g.color : '#0F766E',
        packageNames: g.packageNames.filter((p): p is string => typeof p === 'string'),
        dailyLimitMinutes: Math.max(5, Math.round(g.dailyLimitMinutes)),
        isActive: typeof g.isActive === 'boolean' ? g.isActive : false,
      }))
    : [];

  const schedules: FocusSchedule[] = Array.isArray(rawData.schedules)
    ? rawData.schedules.filter(isValidSchedule).map((s) => ({
        id: s.id,
        title: s.title.trim(),
        iconName: typeof s.iconName === 'string' ? s.iconName : 'time-outline',
        daysOfWeek: s.daysOfWeek.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6),
        startMinuteOfDay: Math.max(0, Math.min(1439, Math.round(s.startMinuteOfDay))),
        endMinuteOfDay: Math.max(0, Math.min(1439, Math.round(s.endMinuteOfDay))),
        blockShortFeeds: typeof s.blockShortFeeds === 'boolean' ? s.blockShortFeeds : true,
        blockAllApps: typeof s.blockAllApps === 'boolean' ? s.blockAllApps : undefined,
        targetPackages: Array.isArray(s.targetPackages)
          ? s.targetPackages.filter((p): p is string => typeof p === 'string')
          : [],
        targetWebsites: Array.isArray(s.targetWebsites)
          ? s.targetWebsites.filter((w): w is string => typeof w === 'string')
          : [],
        isActive: typeof s.isActive === 'boolean' ? s.isActive : false,
      }))
    : [];

  const rawShorts = rawData.shortFeedRules as unknown[];
  const shortFeedRules: ShortFeedRule[] = DEFAULT_SHORT_FEED_RULES.map((def) => {
    const match = rawShorts.find(
      (item) => isRecord(item) && item.platformId === def.platformId,
    ) as Record<string, unknown> | undefined;
    if (!match) return def;
    return {
      platformId: def.platformId,
      enabled: Boolean(match.enabled),
      mode: match.mode === 'allowance' ? 'allowance' : 'block',
      allowanceMinutes:
        typeof match.allowanceMinutes === 'number' && match.allowanceMinutes > 0
          ? Math.round(match.allowanceMinutes)
          : def.allowanceMinutes,
    };
  });

  const dailyLogs: Record<string, DailyFocusLog> = {};
  if (isRecord(rawData.dailyLogs)) {
    for (const [dateKey, val] of Object.entries(rawData.dailyLogs)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !isRecord(val)) continue;
      dailyLogs[dateKey] = {
        date: dateKey,
        usageSecondsByPkg: isRecord(val.usageSecondsByPkg)
          ? (val.usageSecondsByPkg as Record<string, number>)
          : {},
        opensByPkg: isRecord(val.opensByPkg) ? (val.opensByPkg as Record<string, number>) : {},
        extensionMinutesByPkg: isRecord(val.extensionMinutesByPkg)
          ? (val.extensionMinutesByPkg as Record<string, number>)
          : {},
        shortBlockedByPlatform: isRecord(val.shortBlockedByPlatform)
          ? (val.shortBlockedByPlatform as Record<string, number>)
          : {},
        shortSecondsByPlatform: isRecord(val.shortSecondsByPlatform)
          ? (val.shortSecondsByPlatform as Record<string, number>)
          : {},
        websiteBlockedByPattern: isRecord(val.websiteBlockedByPattern)
          ? (val.websiteBlockedByPattern as Record<string, number>)
          : {},
        featureBlockedById: isRecord(val.featureBlockedById)
          ? (val.featureBlockedById as Record<string, number>)
          : {},
        appBlockedByPkg: isRecord(val.appBlockedByPkg)
          ? (val.appBlockedByPkg as Record<string, number>)
          : {},
        interventionsCount: typeof val.interventionsCount === 'number' ? val.interventionsCount : 0,
        focusSessionsCompleted:
          typeof val.focusSessionsCompleted === 'number' ? val.focusSessionsCompleted : 0,
        focusSessionMinutes:
          typeof val.focusSessionMinutes === 'number' ? val.focusSessionMinutes : 0,
        pauseCount: typeof val.pauseCount === 'number' ? val.pauseCount : 0,
        pauseMinutes: typeof val.pauseMinutes === 'number' ? val.pauseMinutes : 0,
        budgetMinutesSnapshot:
          typeof val.budgetMinutesSnapshot === 'number' ? val.budgetMinutesSnapshot : 0,
      };
    }
  }

  const rawPrefs = isRecord(parsed.preferences) ? parsed.preferences : {};
  const theme: ActiveTheme | undefined =
    rawPrefs.theme === 'light' || rawPrefs.theme === 'dark' || rawPrefs.theme === 'oled'
      ? rawPrefs.theme
      : undefined;
  const accent: AccentPaletteId | undefined = isValidAccentPaletteId(rawPrefs.accent)
    ? rawPrefs.accent
    : undefined;
  const strictnessLevel: StrictnessLevel | undefined =
    rawPrefs.strictnessLevel === 'mindful' ||
    rawPrefs.strictnessLevel === 'friction' ||
    rawPrefs.strictnessLevel === 'strict'
      ? rawPrefs.strictnessLevel
      : undefined;

  return {
    ok: true,
    payload: {
      app: BACKUP_APP_ID,
      schemaVersion:
        typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : BACKUP_SCHEMA_VERSION,
      exportedAt:
        typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      data: {
        masterEnabled:
          typeof rawData.masterEnabled === 'boolean' ? rawData.masterEnabled : true,
        adultContentBlockEnabled: Boolean(rawData.adultContentBlockEnabled),
        appRules,
        groups,
        shortFeedRules,
        instagramFeatures: isRecord(rawData.instagramFeatures)
          ? {
              blockExplore: Boolean(rawData.instagramFeatures.blockExplore),
              blockStories: Boolean(rawData.instagramFeatures.blockStories),
              blockSuggestions: Boolean(rawData.instagramFeatures.blockSuggestions),
            }
          : DEFAULT_INSTAGRAM_FEATURES,
        facebookFeatures: isRecord(rawData.facebookFeatures)
          ? {
              blockStories: Boolean(rawData.facebookFeatures.blockStories),
            }
          : DEFAULT_FACEBOOK_FEATURES,
        tiktokFeatures: isRecord(rawData.tiktokFeatures)
          ? {
              blockStories: Boolean(rawData.tiktokFeatures.blockStories),
            }
          : DEFAULT_TIKTOK_FEATURES,
        websiteRules: Array.isArray(rawData.websiteRules)
          ? (rawData.websiteRules as BlockerState['websiteRules']).map((w) => ({
              ...w,
              matchType:
                w.matchType === 'exact' || w.matchType === 'starting' || w.matchType === 'domain'
                  ? w.matchType
                  : w.pattern?.includes('/')
                    ? ('starting' as const)
                    : ('domain' as const),
            }))
          : [],
        schedules,
        dailyLogs,
        appCategoryOverrides: isRecord(rawData.appCategoryOverrides)
          ? (rawData.appCategoryOverrides as BlockerState['appCategoryOverrides'])
          : {},
      },
      preferences: {
        theme,
        accent,
        strictnessLevel,
      },
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFocusLogsCsv(state: BlockerState): string {
  const dates = Object.keys(state.dailyLogs).sort((a, b) => b.localeCompare(a));
  const rows: string[] = [
    [
      'Tanggal',
      'Total Menit Aplikasi Terpantau',
      'Anggaran Harian (Menit)',
      'Short Feeds Ditahan',
      'Total Intervensi Perisai',
      'Sesi Fokus Selesai',
      'Menit Fokus Dalam',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const date of dates) {
    const log = state.dailyLogs[date];
    if (!log) continue;
    const totalUsedMin = Math.round(
      Object.values(log.usageSecondsByPkg).reduce((a, b) => a + (b || 0), 0) / 60,
    );
    const totalShorts = Object.values(log.shortBlockedByPlatform).reduce(
      (a, b) => a + (b || 0),
      0,
    );

    rows.push(
      [
        date,
        totalUsedMin,
        log.budgetMinutesSnapshot,
        totalShorts,
        log.interventionsCount,
        log.focusSessionsCompleted,
        log.focusSessionMinutes,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${rows.join('\n')}`;
}

export type SaveFileResult =
  | { status: 'saved'; fileName: string; folderName: string }
  | { status: 'canceled' };

function formatPickedFolderName(rawName: string | undefined): string {
  if (!rawName) return 'penyimpanan perangkat';
  let decoded = rawName;
  try {
    decoded = decodeURIComponent(rawName);
  } catch {
    // keep rawName
  }
  const colonIdx = decoded.lastIndexOf(':');
  const clean = (colonIdx >= 0 ? decoded.slice(colonIdx + 1) : decoded).trim();
  return clean || 'penyimpanan perangkat';
}

function isPickerCancelledError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.message.toLowerCase().includes('cancel');
}

export async function saveTextFileToDevice(
  filename: string,
  content: string,
  mimeType: string,
): Promise<SaveFileResult> {
  if (Platform.OS === 'web') {
    const doc = (globalThis as { document?: Document }).document;
    if (!doc) {
      throw new Error('Download tidak didukung di lingkungan ini.');
    }
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = doc.createElement('a');
    link.href = url;
    link.download = filename;
    doc.body.appendChild(link);
    link.click();
    doc.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { status: 'saved', fileName: filename, folderName: 'Unduhan' };
  }

  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isPickerCancelledError(error)) {
      return { status: 'canceled' };
    }
    throw error;
  }

  const targetFile = directory.createFile(filename, mimeType);
  targetFile.write(content);

  return {
    status: 'saved',
    fileName: targetFile.name || filename,
    folderName: formatPickedFolderName(directory.name),
  };
}

export async function shareTextFile(
  filename: string,
  content: string,
  mimeType: string,
  dialogTitle: string,
): Promise<{ shared: boolean }> {
  if (Platform.OS === 'web') {
    await saveTextFileToDevice(filename, content, mimeType);
    return { shared: true };
  }

  const file = new File(Paths.cache, filename);
  if (file.exists) {
    file.delete();
  }
  file.create();
  file.write(content);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { shared: false };
  }

  await Sharing.shareAsync(file.uri, {
    mimeType,
    dialogTitle,
  });
  return { shared: true };
}

export async function pickBackupJsonFile(): Promise<
  { canceled: true } | { canceled: false; content: string; name: string }
> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { canceled: true };
  }

  const asset = result.assets[0];
  if (Platform.OS === 'web') {
    if (asset.file) {
      const content = await asset.file.text();
      return { canceled: false, content, name: asset.name };
    }
    const response = await fetch(asset.uri);
    const content = await response.text();
    return { canceled: false, content, name: asset.name };
  }

  const pickedFile = new File(asset.uri);
  const content = await pickedFile.text();
  return { canceled: false, content, name: asset.name };
}
