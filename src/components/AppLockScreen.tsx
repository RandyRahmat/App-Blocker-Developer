import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  authenticateWithBiometric,
  BiometricSupportInfo,
  cancelBiometricAuthentication,
  PIN_LENGTH,
  verifyStoredPin,
} from '../services/commitmentLock';
import { PinPad } from './PinPad';

interface AppLockScreenProps {
  biometricEnabled: boolean;
  biometricSupport: BiometricSupportInfo;
  onUnlock: () => void;
}

export function AppLockScreen({
  biometricEnabled,
  biometricSupport,
  onUnlock,
}: AppLockScreenProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [pin, setPin] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAppActive, setIsAppActive] = useState(() => AppState.currentState === 'active');
  const biometricPendingRef = useRef(false);
  const biometricRequestIdRef = useRef(0);
  const pinCheckingRef = useRef(false);
  const autoPromptedRef = useRef(false);
  const mountedRef = useRef(true);

  const canUseBiometric = biometricEnabled && biometricSupport.available;

  useEffect(() => {
    mountedRef.current = true;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setIsAppActive(true);
      } else if (nextState === 'background') {
        setIsAppActive(false);
        autoPromptedRef.current = false;
        biometricRequestIdRef.current += 1;
        biometricPendingRef.current = false;
        void cancelBiometricAuthentication();
      }
    });

    return () => {
      mountedRef.current = false;
      sub.remove();
      biometricRequestIdRef.current += 1;
      if (biometricPendingRef.current) {
        biometricPendingRef.current = false;
        void cancelBiometricAuthentication();
      }
    };
  }, []);

  const triggerBiometric = useCallback(async () => {
    if (!canUseBiometric || biometricPendingRef.current || AppState.currentState !== 'active') {
      return;
    }
    const requestId = ++biometricRequestIdRef.current;
    biometricPendingRef.current = true;
    try {
      const ok = await authenticateWithBiometric('Buka kunci App Blocker');
      if (ok && mountedRef.current && biometricRequestIdRef.current === requestId) {
        onUnlock();
      }
    } finally {
      if (biometricRequestIdRef.current === requestId) {
        biometricPendingRef.current = false;
      }
    }
  }, [canUseBiometric, onUnlock]);

  useEffect(() => {
    if (!isAppActive || !canUseBiometric || autoPromptedRef.current) return;

    const timer = setTimeout(() => {
      if (!mountedRef.current || AppState.currentState !== 'active' || autoPromptedRef.current) {
        return;
      }
      autoPromptedRef.current = true;
      void triggerBiometric();
    }, 150);

    return () => clearTimeout(timer);
  }, [isAppActive, canUseBiometric, triggerBiometric]);

  const handlePinChange = async (next: string) => {
    setPin(next);
    if (errorMessage) setErrorMessage(null);

    if (next.length < PIN_LENGTH || pinCheckingRef.current) return;
    pinCheckingRef.current = true;
    try {
      const matched = await verifyStoredPin(next);
      if (matched) {
        setPin('');
        biometricRequestIdRef.current += 1;
        if (biometricPendingRef.current) {
          biometricPendingRef.current = false;
          void cancelBiometricAuthentication();
        }
        onUnlock();
      } else {
        setPin('');
        setErrorMessage('PIN salah, silakan coba lagi.');
      }
    } finally {
      pinCheckingRef.current = false;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.lockBadge}>
        <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
      </View>
      <Text style={styles.title}>App Blocker Terkunci</Text>
      <Text style={styles.subtitle}>
        {canUseBiometric
          ? `Masukkan PIN 6 digit atau gunakan ${biometricSupport.label.toLowerCase()} untuk mengubah aturan`
          : 'Masukkan PIN komitmen 6 digit untuk membuka pengaturan blokir'}
      </Text>

      <PinPad
        value={pin}
        errorMessage={errorMessage}
        biometricVisible={canUseBiometric}
        biometricIcon={biometricSupport.icon}
        onChange={(next) => void handlePinChange(next)}
        onPressBiometric={() => void triggerBiometric()}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      paddingBottom: 20,
    },
    lockBadge: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    title: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
      marginTop: 6,
      marginBottom: 22,
      maxWidth: 290,
      lineHeight: 19,
    },
  });
