import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';

export type DialogTone = 'default' | 'danger' | 'success' | 'warning';

export interface DialogButton {
  label: string;
  variant?: 'cancel' | 'primary' | 'danger';
  onPress?: () => void;
}

export interface DialogConfig {
  title: string;
  message: string;
  messageAlign?: 'center' | 'left';
  bullets?: string[];
  tone?: DialogTone;
  icon?: keyof typeof Ionicons.glyphMap;
  buttons?: DialogButton[];
}

interface AppDialogOverlayProps {
  dialog: DialogConfig;
  onClose: () => void;
}

export function AppDialogOverlay({ dialog, onClose }: AppDialogOverlayProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const tone = dialog.tone ?? 'default';
  const iconName: keyof typeof Ionicons.glyphMap =
    dialog.icon ??
    (tone === 'danger'
      ? 'shield-outline'
      : tone === 'success'
        ? 'checkmark-circle-outline'
        : tone === 'warning'
          ? 'alert-circle-outline'
          : 'information-circle-outline');

  const badgeColors =
    tone === 'danger'
      ? { bg: colors.shieldBg, fg: colors.shield }
      : tone === 'warning'
        ? { bg: colors.warningBg, fg: colors.warning }
        : tone === 'success'
          ? { bg: colors.safeBg, fg: colors.safe }
          : { bg: colors.primaryLight, fg: colors.primary };

  const buttons: DialogButton[] =
    dialog.buttons && dialog.buttons.length > 0
      ? dialog.buttons
      : [{ label: 'Mengerti', variant: 'primary' }];

  return (
    <View style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.card}>
        <View style={[styles.iconBadge, { backgroundColor: badgeColors.bg }]}>
          <Ionicons name={iconName} size={24} color={badgeColors.fg} />
        </View>

        <Text style={styles.title}>{dialog.title}</Text>
        <Text
          style={[
            styles.message,
            dialog.messageAlign === 'left' && styles.messageLeft,
          ]}
        >
          {dialog.message}
        </Text>

        {dialog.bullets && dialog.bullets.length > 0 ? (
          <View style={styles.bulletList}>
            {dialog.bullets.map((point, idx) => (
              <View key={`bullet-${idx}`} style={styles.bulletRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.bulletText}>{point}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.buttonRow}>
          {buttons.map((btn, idx) => {
            const variant = btn.variant ?? 'primary';
            const isCancel = variant === 'cancel';
            const isDanger = variant === 'danger';
            return (
              <Pressable
                key={`${btn.label}-${idx}`}
                style={({ pressed }) => [
                  styles.button,
                  isCancel && styles.buttonCancel,
                  !isCancel && !isDanger && styles.buttonPrimary,
                  isDanger && styles.buttonDanger,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => {
                  onClose();
                  btn.onPress?.();
                }}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={[
                    styles.buttonText,
                    isCancel ? styles.buttonTextCancel : styles.buttonTextSolid,
                  ]}
                >
                  {btn.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

interface AppDialogModalProps {
  dialog: DialogConfig | null;
  onClose: () => void;
}

export function AppDialogModal({ dialog, onClose }: AppDialogModalProps) {
  return (
    <Modal
      visible={Boolean(dialog)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {dialog ? <AppDialogOverlay dialog={dialog} onClose={onClose} /> : null}
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: colors.backdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
      zIndex: 50,
    },
    card: {
      width: '100%',
      maxWidth: 344,
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingHorizontal: 20,
      paddingTop: 22,
      paddingBottom: 18,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    iconBadge: {
      width: 50,
      height: 50,
      borderRadius: 25,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    title: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    message: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textMuted,
      textAlign: 'center',
      marginTop: 6,
    },
    messageLeft: {
      width: '100%',
      textAlign: 'left',
    },
    bulletList: {
      width: '100%',
      gap: 7,
      marginTop: 10,
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
    },
    bulletDot: {
      fontSize: 13,
      lineHeight: 19,
      fontWeight: '700',
      color: colors.primary,
    },
    bulletText: {
      flex: 1,
      fontSize: 12.5,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: 'left',
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 20,
      width: '100%',
    },
    button: {
      flex: 1,
      paddingVertical: 11,
      paddingHorizontal: 10,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonPressed: {
      opacity: 0.82,
    },
    buttonCancel: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonPrimary: {
      backgroundColor: colors.primary,
    },
    buttonDanger: {
      backgroundColor: colors.shield,
    },
    buttonText: {
      width: '100%',
      textAlign: 'center',
      fontSize: 14,
      fontWeight: '700',
    },
    buttonTextCancel: {
      color: colors.text,
    },
    buttonTextSolid: {
      color: '#FFFFFF',
    },
  });
