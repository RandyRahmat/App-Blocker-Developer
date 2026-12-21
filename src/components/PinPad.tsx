import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { PIN_LENGTH } from '../services/commitmentLock';
import { triggerSubtleFeedback } from '../utils/haptics';

interface PinPadProps {
  value: string;
  length?: number;
  errorMessage?: string | null;
  biometricIcon?: 'finger-print-outline' | 'scan-outline';
  biometricVisible?: boolean;
  onChange: (next: string) => void;
  onPressBiometric?: () => void;
}

const KEYPAD_ROWS: (string | 'biometric' | 'backspace')[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['biometric', '0', 'backspace'],
];

export function PinPad({
  value,
  length = PIN_LENGTH,
  errorMessage,
  biometricIcon = 'finger-print-outline',
  biometricVisible = false,
  onChange,
  onPressBiometric,
}: PinPadProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!errorMessage) return;
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -10, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -7, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 7, duration: 40, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -3, duration: 35, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();
  }, [errorMessage, shakeAnim]);

  const handleDigit = (digit: string) => {
    if (value.length >= length) return;
    triggerSubtleFeedback(8);
    onChange(`${value}${digit}`);
  };

  const handleBackspace = () => {
    if (value.length === 0) return;
    triggerSubtleFeedback(8);
    onChange(value.slice(0, -1));
  };

  return (
    <View style={styles.wrapper}>
      <Animated.View style={[styles.dotsRow, { transform: [{ translateX: shakeAnim }] }]}>
        {Array.from({ length }, (_, index) => {
          const filled = index < value.length;
          return (
            <View
              key={index}
              style={[
                styles.dot,
                filled && styles.dotFilled,
                Boolean(errorMessage) && styles.dotError,
              ]}
            />
          );
        })}
      </Animated.View>

      <Text style={[styles.errorText, !errorMessage && styles.errorHidden]}>
        {errorMessage || ' '}
      </Text>

      <View style={styles.grid}>
        {KEYPAD_ROWS.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.row}>
            {row.map((key) => {
              if (key === 'biometric') {
                if (!biometricVisible || !onPressBiometric) {
                  return <View key="empty" style={styles.keySpacer} />;
                }
                return (
                  <Pressable
                    key="biometric"
                    style={({ pressed }) => [styles.keyBtn, styles.keyGhost, pressed && styles.keyPressed]}
                    onPress={onPressBiometric}
                    accessibilityLabel="Buka dengan biometrik"
                  >
                    <Ionicons name={biometricIcon} size={26} color={colors.primary} />
                  </Pressable>
                );
              }

              if (key === 'backspace') {
                return (
                  <Pressable
                    key="backspace"
                    style={({ pressed }) => [styles.keyBtn, styles.keyGhost, pressed && styles.keyPressed]}
                    onPress={handleBackspace}
                    onLongPress={() => onChange('')}
                    accessibilityLabel="Hapus angka"
                  >
                    <Ionicons name="backspace-outline" size={24} color={colors.text} />
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={key}
                  style={({ pressed }) => [styles.keyBtn, pressed && styles.keyPressed]}
                  onPress={() => handleDigit(key)}
                  accessibilityLabel={`Angka ${key}`}
                >
                  <Text style={styles.keyText}>{key}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    wrapper: {
      alignItems: 'center',
      width: '100%',
    },
    dotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      marginTop: 8,
    },
    dot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: 'transparent',
    },
    dotFilled: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    dotError: {
      borderColor: colors.shield,
      backgroundColor: colors.shieldBg,
    },
    errorText: {
      marginTop: 10,
      marginBottom: 14,
      fontSize: 12,
      fontWeight: '600',
      color: colors.shield,
      textAlign: 'center',
      minHeight: 16,
    },
    errorHidden: {
      opacity: 0,
    },
    grid: {
      gap: 12,
      width: '100%',
      maxWidth: 276,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 14,
    },
    keySpacer: {
      width: 72,
      height: 60,
    },
    keyBtn: {
      width: 72,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    keyGhost: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
    keyPressed: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    keyText: {
      fontSize: 23,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
  });
