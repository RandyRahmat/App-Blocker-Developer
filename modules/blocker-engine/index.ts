import { EventSubscription, requireOptionalNativeModule } from 'expo-modules-core';

export type PermissionTarget =
  | 'usage'
  | 'accessibility'
  | 'overlay'
  | 'battery'
  | 'notifications'
  | 'device_admin';

export interface NativePermissionsStatus {
  usageAccess: boolean;
  accessibility: boolean;
  overlay: boolean;
  notifications: boolean;
  batteryOptimizationIgnored: boolean;
  deviceAdmin: boolean;
}

export interface NativeInstalledApp {
  packageName: string;
  appName: string;
  iconUri?: string | null;
}

export interface QuickActionEvent {
  action: string;
}

export interface EngineRuntimeEvent {
  type: 'short_feed_blocked' | 'website_blocked' | 'extension_granted' | string;
  platformId?: string;
  pattern?: string;
  packageName?: string;
  count?: number;
  extraMinutes?: number;
}

interface BlockerEngineNativeModule {
  consumePendingQuickAction(): string | null;
  getPermissionsStatus(): Promise<NativePermissionsStatus>;
  openPermissionSettings(target: PermissionTarget): Promise<boolean>;
  disableDeviceAdmin(): Promise<boolean>;
  getInstalledApps(includeIcons: boolean): Promise<NativeInstalledApp[]>;
  resolvePackagesMeta(packageNames: string[]): Promise<NativeInstalledApp[]>;
  syncEngineConfig(rawConfigJson: string): Promise<boolean>;
  getTodayRuntimeSnapshot(): Promise<string>;
  showFocusNotification(
    titleText: string,
    buttonText: string,
    accentColor?: string,
  ): Promise<void>;
  dismissFocusNotification(): Promise<void>;
  previewCalmShield(appName: string, subtitle: string): Promise<boolean>;
  addListener(
    eventName: 'onQuickAction',
    listener: (event: QuickActionEvent) => void,
  ): EventSubscription;
  addListener(
    eventName: 'onEngineEvent',
    listener: (event: EngineRuntimeEvent) => void,
  ): EventSubscription;
}

const nativeModule =
  requireOptionalNativeModule<BlockerEngineNativeModule>('BlockerEngine');

export function isBlockerEngineNativeAvailable(): boolean {
  return nativeModule !== null;
}

export function consumePendingQuickAction(): string | null {
  if (!nativeModule) return null;
  return nativeModule.consumePendingQuickAction();
}

export async function getNativePermissionsStatus(): Promise<NativePermissionsStatus> {
  if (!nativeModule) {
    return {
      usageAccess: false,
      accessibility: false,
      overlay: false,
      notifications: false,
      batteryOptimizationIgnored: false,
      deviceAdmin: false,
    };
  }
  return nativeModule.getPermissionsStatus();
}

export async function openNativePermissionSettings(
  target: PermissionTarget,
): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.openPermissionSettings(target);
}

export async function disableNativeDeviceAdmin(): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.disableDeviceAdmin();
}

export async function getNativeInstalledApps(
  includeIcons = true,
): Promise<NativeInstalledApp[]> {
  if (!nativeModule) return [];
  return nativeModule.getInstalledApps(includeIcons);
}

export async function resolveNativePackagesMeta(
  packageNames: string[],
): Promise<NativeInstalledApp[]> {
  if (!nativeModule || packageNames.length === 0) return [];
  return nativeModule.resolvePackagesMeta(packageNames);
}

export async function syncNativeEngineConfig(rawConfigJson: string): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.syncEngineConfig(rawConfigJson);
}

export async function getNativeTodayRuntimeSnapshot(): Promise<string | null> {
  if (!nativeModule) return null;
  return nativeModule.getTodayRuntimeSnapshot();
}

export async function showNativeFocusNotification(
  titleText: string,
  buttonText = '+ Fokus',
  accentColor = '#0F766E',
): Promise<boolean> {
  if (!nativeModule) return false;
  await nativeModule.showFocusNotification(titleText, buttonText, accentColor);
  return true;
}

export async function dismissNativeFocusNotification(): Promise<void> {
  if (!nativeModule) return;
  await nativeModule.dismissFocusNotification();
}

export async function previewNativeCalmShield(
  appName: string,
  subtitle: string,
): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.previewCalmShield(appName, subtitle);
}

export function addQuickActionListener(
  listener: (event: QuickActionEvent) => void,
): EventSubscription | null {
  if (!nativeModule) return null;
  return nativeModule.addListener('onQuickAction', listener);
}

export function addEngineEventListener(
  listener: (event: EngineRuntimeEvent) => void,
): EventSubscription | null {
  if (!nativeModule) return null;
  return nativeModule.addListener('onEngineEvent', listener);
}
