import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  addQuickActionListener,
  consumePendingQuickAction,
  dismissNativeFocusNotification,
  isBlockerEngineNativeAvailable,
  showNativeFocusNotification,
} from '../../modules/blocker-engine';
import { DEFAULT_STATUS_TEMPLATE } from '../constants/defaults';
import { BlockerNotificationSettings } from '../types/blocker';
import { formatDurationMinutes } from '../utils/timeFormat';

export const DAILY_RECAP_ID = 'app-blocker-daily-recap';
export const ONGOING_STATUS_ID = 'app-blocker-ongoing-status';
export const QUICK_FOCUS_CATEGORY_ID = 'app-blocker-quick-focus';
export const ACTION_START_FOCUS = 'quick_focus';

const DAILY_RECAP_CHANNEL_ID = 'daily-focus-recap';
const ONGOING_STATUS_CHANNEL_ID = 'ongoing-focus-status';

export interface StatusNotificationPreviewInfo {
  remainingBudgetMinutes: number;
  usedMinutesToday: number;
  shortsBlockedToday: number;
  streakDays: number;
  masterEnabled: boolean;
  quickFocusActive: boolean;
  accentColor?: string;
  template?: string;
}

export function hasTemplateVariable(template: string, variableKey: string): boolean {
  return template.toLowerCase().includes(variableKey.toLowerCase());
}

export function insertTemplateVariable(
  template: string,
  variableKey: string,
  selection?: { start: number; end: number } | null,
): { text: string; nextCursor: number | null } {
  if (hasTemplateVariable(template, variableKey)) {
    return { text: template, nextCursor: null };
  }

  if (selection) {
    const start = Math.min(selection.start, template.length);
    const end = Math.min(selection.end, template.length);
    const before = template.slice(0, start);
    const after = template.slice(end);
    const lead = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const trail = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
    const inserted = `${lead}${variableKey}${trail}`;
    return {
      text: `${before}${inserted}${after}`,
      nextCursor: before.length + inserted.length,
    };
  }

  const sep = template.length > 0 && !/\s$/.test(template) ? ' ' : '';
  return {
    text: `${template}${sep}${variableKey}`,
    nextCursor: null,
  };
}

export function formatFocusStatusTitle(
  template: string | undefined,
  info?: StatusNotificationPreviewInfo,
): string {
  const raw = template?.trim() ? template.trim() : DEFAULT_STATUS_TEMPLATE;
  const remLabel = formatDurationMinutes(info?.remainingBudgetMinutes ?? 0);
  const usedLabel = formatDurationMinutes(info?.usedMinutesToday ?? 0);
  const shortsLabel = String(info?.shortsBlockedToday ?? 0);
  const streakLabel = String(info?.streakDays ?? 0);
  const shieldLabel = info?.quickFocusActive
    ? 'Fokus Instan'
    : info?.masterEnabled !== false
      ? 'Perisai Aktif'
      : 'Perisai Jeda';

  return raw
    .replace(/\{sisa_kuota\}/gi, remLabel)
    .replace(/\{terpakai\}/gi, usedLabel)
    .replace(/\{short_ditahan\}/gi, shortsLabel)
    .replace(/\{streak\}/gi, streakLabel)
    .replace(/\{status_perisai\}/gi, shieldLabel);
}

let initialized = false;
let recapChannelReady = false;
let ongoingChannelReady = false;

export async function initializeNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  if (!initialized) {
    initialized = true;
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const isOngoing = notification.request.identifier === ONGOING_STATUS_ID;
        return {
          shouldShowBanner: !isOngoing,
          shouldShowList: true,
          shouldPlaySound: !isOngoing,
          shouldSetBadge: false,
        };
      },
    });
  }

  if (Platform.OS === 'android') {
    if (!recapChannelReady) {
      try {
        await Notifications.setNotificationChannelAsync(DAILY_RECAP_CHANNEL_ID, {
          name: 'Evaluasi Fokus Harian',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
        recapChannelReady = true;
      } catch {
        recapChannelReady = false;
      }
    }

    if (!ongoingChannelReady) {
      try {
        await Notifications.setNotificationChannelAsync(ONGOING_STATUS_CHANNEL_ID, {
          name: 'Status Perisai Fokus',
          importance: Notifications.AndroidImportance.LOW,
          enableVibrate: false,
          showBadge: false,
        });
        ongoingChannelReady = true;
      } catch {
        ongoingChannelReady = false;
      }
    }
  }

  try {
    await Notifications.setNotificationCategoryAsync(QUICK_FOCUS_CATEGORY_ID, [
      {
        identifier: ACTION_START_FOCUS,
        buttonTitle: '+ Mulai Fokus',
        options: {
          opensAppToForeground: true,
        },
      },
    ]);
  } catch {
    // Ignore unsupported runtime category registration
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.granted;
  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }

  if (!granted) return false;
  await initializeNotifications();
  return true;
}

export async function syncDailyRecapNotification(
  settings: BlockerNotificationSettings,
  accentColor = '#0F766E',
): Promise<void> {
  if (Platform.OS === 'web') return;
  await initializeNotifications();

  await Notifications.cancelScheduledNotificationAsync(DAILY_RECAP_ID).catch(() => {});

  if (!settings.dailyRecapEnabled) return;

  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_RECAP_ID,
    content: {
      title: 'Evaluasi Fokus & Waktu Layar Hari Ini',
      subtitle: 'App Blocker • Rekap Malam',
      body: 'Cek berapa menit waktu produktif yang berhasil kamu selamatkan dari distraksi hari ini.',
      color: accentColor,
      sound: 'default',
      categoryIdentifier: QUICK_FOCUS_CATEGORY_ID,
      data: { kind: 'daily-recap' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: settings.dailyRecapHour,
      minute: settings.dailyRecapMinute,
      channelId: Platform.OS === 'android' && recapChannelReady ? DAILY_RECAP_CHANNEL_ID : undefined,
    },
  });
}

export async function showOngoingFocusNotification(
  info: StatusNotificationPreviewInfo,
): Promise<void> {
  if (Platform.OS === 'web') return;
  const accentColor = info.accentColor || '#0F766E';
  const titleText = formatFocusStatusTitle(info.template, info);
  const buttonText = info.quickFocusActive ? 'Fokus Aktif' : '+ Fokus';

  if (Platform.OS === 'android' && isBlockerEngineNativeAvailable()) {
    await Notifications.dismissNotificationAsync(ONGOING_STATUS_ID).catch(() => {});
    const shown = await showNativeFocusNotification(titleText, buttonText, accentColor);
    if (shown) return;
  }

  await initializeNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: ONGOING_STATUS_ID,
    content: {
      title: titleText,
      color: accentColor,
      sticky: true,
      autoDismiss: false,
      sound: false,
      categoryIdentifier: QUICK_FOCUS_CATEGORY_ID,
      data: { kind: 'ongoing-status' },
    },
    trigger:
      Platform.OS === 'android' && ongoingChannelReady
        ? { channelId: ONGOING_STATUS_CHANNEL_ID }
        : null,
  });
}

export async function dismissOngoingFocusNotification(): Promise<void> {
  if (Platform.OS === 'web') return;
  await dismissNativeFocusNotification().catch(() => {});
  await Notifications.dismissNotificationAsync(ONGOING_STATUS_ID).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(ONGOING_STATUS_ID).catch(() => {});
}

export { addQuickActionListener, consumePendingQuickAction };
