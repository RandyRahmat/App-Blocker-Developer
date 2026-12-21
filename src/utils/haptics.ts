import { Platform, Vibration } from 'react-native';

/**
 * Triggers a brief tactile pulse on Android without adding extra native dependencies.
 */
export function triggerSubtleFeedback(durationMs = 10): void {
  if (Platform.OS !== 'android') return;
  try {
    Vibration.vibrate(durationMs);
  } catch {
    // Ignore on devices without vibrate permission or hardware.
  }
}

/**
 * Slightly firmer pulse for completed actions such as saving a rule or starting focus.
 */
export function triggerSuccessFeedback(): void {
  triggerSubtleFeedback(16);
}

/**
 * Distinct pulse when a strict commitment check or warning is triggered.
 */
export function triggerWarningFeedback(): void {
  triggerSubtleFeedback(24);
}
