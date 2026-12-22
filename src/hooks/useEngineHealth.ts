import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import {
  getNativePermissionsStatus,
  isBlockerEngineNativeAvailable,
  NativePermissionsStatus,
  openNativePermissionSettings,
  PermissionTarget,
} from '../../modules/blocker-engine';

export interface EngineHealthState {
  nativeAvailable: boolean;
  permissions: NativePermissionsStatus;
  coreReady: boolean;
  missingCoreCount: number;
  refreshPermissions: () => Promise<void>;
  openPermission: (target: PermissionTarget) => Promise<boolean>;
}

const DEFAULT_PERMS: NativePermissionsStatus = {
  usageAccess: false,
  accessibility: false,
  overlay: false,
  notifications: false,
  batteryOptimizationIgnored: false,
  deviceAdmin: false,
};

export function useEngineHealth(): EngineHealthState {
  const nativeAvailable = Platform.OS === 'android' && isBlockerEngineNativeAvailable();
  const [permissions, setPermissions] = useState<NativePermissionsStatus>(DEFAULT_PERMS);

  const refreshPermissions = useCallback(async () => {
    if (!nativeAvailable) return;
    try {
      const next = await getNativePermissionsStatus();
      setPermissions(next);
    } catch {
      // keep previous status
    }
  }, [nativeAvailable]);

  useEffect(() => {
    void refreshPermissions();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshPermissions();
      }
    });
    return () => sub.remove();
  }, [refreshPermissions]);

  const openPermission = useCallback(
    async (target: PermissionTarget) => {
      if (!nativeAvailable) return false;
      return openNativePermissionSettings(target);
    },
    [nativeAvailable],
  );

  // Core blocking requires Usage Access + Accessibility Service
  const missingCoreCount =
    (permissions.usageAccess ? 0 : 1) + (permissions.accessibility ? 0 : 1);
  const coreReady = nativeAvailable && missingCoreCount === 0;

  return {
    nativeAvailable,
    permissions,
    coreReady,
    missingCoreCount,
    refreshPermissions,
    openPermission,
  };
}
