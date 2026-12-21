import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const PIN_LENGTH = 6;

const LOCK_SETTINGS_STORAGE_KEY = '@app_blocker_lock_settings_v1';
const PIN_SECURE_STORE_KEY = 'app_blocker_commitment_pin_v1';

export type StrictnessLevel = 'mindful' | 'friction' | 'strict';

export interface CommitmentLockSettings {
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  strictnessLevel: StrictnessLevel;
  strictUntilTimestamp: number | null;
}

export const DEFAULT_COMMITMENT_LOCK_SETTINGS: CommitmentLockSettings = {
  appLockEnabled: false,
  biometricEnabled: false,
  strictnessLevel: 'mindful',
  strictUntilTimestamp: null,
};

export interface BiometricSupportInfo {
  available: boolean;
  label: string;
  icon: 'finger-print-outline' | 'scan-outline';
}

async function writeSecretPin(pin: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(PIN_SECURE_STORE_KEY, pin);
    return;
  }
  await SecureStore.setItemAsync(PIN_SECURE_STORE_KEY, pin);
}

async function readSecretPin(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(PIN_SECURE_STORE_KEY);
  }
  try {
    return await SecureStore.getItemAsync(PIN_SECURE_STORE_KEY);
  } catch {
    return null;
  }
}

export async function clearStoredPin(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(PIN_SECURE_STORE_KEY);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(PIN_SECURE_STORE_KEY);
  } catch {
    // ignore if already removed
  }
}

export async function saveStoredPin(pin: string): Promise<void> {
  await writeSecretPin(pin);
}

export async function verifyStoredPin(pin: string): Promise<boolean> {
  const saved = await readSecretPin();
  return Boolean(saved && saved === pin);
}

export async function hasStoredPin(): Promise<boolean> {
  const saved = await readSecretPin();
  return Boolean(saved && saved.length === PIN_LENGTH);
}

export async function loadCommitmentLockSettings(): Promise<{
  settings: CommitmentLockSettings;
  hasPin: boolean;
}> {
  try {
    const [raw, pinExists] = await Promise.all([
      AsyncStorage.getItem(LOCK_SETTINGS_STORAGE_KEY),
      hasStoredPin(),
    ]);
    if (!raw) {
      return {
        settings: DEFAULT_COMMITMENT_LOCK_SETTINGS,
        hasPin: pinExists,
      };
    }
    const parsed = JSON.parse(raw) as Partial<CommitmentLockSettings>;
    const strictnessLevel: StrictnessLevel =
      parsed.strictnessLevel === 'mindful' ||
      parsed.strictnessLevel === 'friction' ||
      parsed.strictnessLevel === 'strict'
        ? parsed.strictnessLevel
        : 'mindful';

    const strictUntilTimestamp =
      typeof parsed.strictUntilTimestamp === 'number' &&
      Number.isFinite(parsed.strictUntilTimestamp) &&
      parsed.strictUntilTimestamp > Date.now()
        ? parsed.strictUntilTimestamp
        : null;

    return {
      settings: {
        appLockEnabled: Boolean(parsed.appLockEnabled) && pinExists,
        biometricEnabled: Boolean(parsed.biometricEnabled) && pinExists,
        strictnessLevel: strictnessLevel === 'strict' && !pinExists && !strictUntilTimestamp ? 'friction' : strictnessLevel,
        strictUntilTimestamp,
      },
      hasPin: pinExists,
    };
  } catch {
    return {
      settings: DEFAULT_COMMITMENT_LOCK_SETTINGS,
      hasPin: false,
    };
  }
}

export async function saveCommitmentLockSettings(
  settings: CommitmentLockSettings,
): Promise<void> {
  await AsyncStorage.setItem(LOCK_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export async function getBiometricSupport(): Promise<BiometricSupportInfo> {
  if (Platform.OS === 'web') {
    return { available: false, label: 'Biometrik', icon: 'finger-print-outline' };
  }

  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);

    if (!hasHardware || !isEnrolled || types.length === 0) {
      return { available: false, label: 'Biometrik', icon: 'finger-print-outline' };
    }

    const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const hasFingerprint = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);

    if (hasFace && !hasFingerprint) {
      return { available: true, label: 'Face ID / Wajah', icon: 'scan-outline' };
    }
    return {
      available: true,
      label: hasFace ? 'Sidik Jari / Wajah' : 'Sidik Jari',
      icon: 'finger-print-outline',
    };
  } catch {
    return { available: false, label: 'Biometrik', icon: 'finger-print-outline' };
  }
}

export async function authenticateWithBiometric(
  promptMessage = 'Buka kunci App Blocker',
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Gunakan PIN',
      disableDeviceFallback: true,
    });
    return result.success;
  } catch {
    return false;
  }
}

export async function cancelBiometricAuthentication(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await LocalAuthentication.cancelAuthenticate();
  } catch {
    // ignore if no authentication is active
  }
}
