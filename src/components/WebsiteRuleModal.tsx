import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WEBSITE_SUGGESTIONS } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { NewWebsiteRuleInput, WebsiteRule } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';

interface WebsiteRuleModalProps {
  visible: boolean;
  editingRule: WebsiteRule | null;
  onSave: (input: NewWebsiteRuleInput, editingId?: string) => void;
  onDelete?: (rule: WebsiteRule) => void;
  onClose: () => void;
}

function normalizePatternPreview(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^(www\.|m\.|mobile\.)/, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

export function WebsiteRuleModal({
  visible,
  editingRule,
  onSave,
  onDelete,
  onClose,
}: WebsiteRuleModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [pattern, setPattern] = useState('');
  const [label, setLabel] = useState('');
  const [scheduleOnly, setScheduleOnly] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingRule) {
      setPattern(editingRule.pattern);
      setLabel(editingRule.label);
      setScheduleOnly(editingRule.scheduleOnly);
      return;
    }
    setPattern('');
    setLabel('');
    setScheduleOnly(false);
  }, [visible, editingRule]);

  const normalized = normalizePatternPreview(pattern);
  const canSave = normalized.includes('.') && normalized.length >= 3;

  const handleSave = () => {
    if (!canSave) return;
    onSave(
      {
        pattern: normalized,
        label: label.trim() || normalized,
        scheduleOnly,
        isActive: editingRule ? editingRule.isActive : true,
      },
      editingRule?.id,
    );
    onClose();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={editingRule ? 'Edit Blokir Website' : 'Blokir Website'}
      subtitle="Memeriksa Address Bar di semua browser terinstal (Chrome, Brave, Vivaldi, Zen, Helium, Titanium, Firefox, dll)"
      icon="globe-outline"
      headerRight={
        editingRule && onDelete ? (
          <Pressable
            style={styles.deleteBtn}
            onPress={() => {
              onClose();
              onDelete(editingRule);
            }}
            hitSlop={8}
            accessibilityLabel="Hapus aturan website"
          >
            <Ionicons name="trash-outline" size={18} color={colors.shield} />
          </Pressable>
        ) : undefined
      }
      footer={
        <BottomSheetSaveButton
          label={editingRule ? 'Simpan Perubahan' : 'Blokir Website'}
          disabled={!canSave}
          onPress={handleSave}
        />
      }
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Domain atau Path URL</Text>
          <TextInput
            value={pattern}
            onChangeText={setPattern}
            placeholder="Contoh: reddit.com atau youtube.com/shorts"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />
          {normalized.length > 0 ? (
            <Text style={styles.hintText}>
              Target dicocokkan: <Text style={styles.hintBold}>{normalized}</Text>
            </Text>
          ) : (
            <Text style={styles.hintText}>
              Bisa berupa domain penuh (`x.com`) atau halaman spesifik (`instagram.com/reels`).
            </Text>
          )}
        </View>

        {!editingRule ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Saran Cepat</Text>
            <View style={styles.chipsWrap}>
              {WEBSITE_SUGGESTIONS.map((item) => {
                const selected = normalized === item.pattern;
                return (
                  <Pressable
                    key={item.pattern}
                    style={[styles.presetChip, selected && styles.presetChipSelected]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setPattern(item.pattern);
                      setLabel(item.label);
                    }}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        selected && styles.presetChipTextSelected,
                      ]}
                    >
                      {item.pattern}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Label Tampilan (Opsional)</Text>
          <TextInput
            value={label}
            onChangeText={setLabel}
            placeholder="Contoh: Reddit / X Web"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Kapan Website Diblokir?</Text>
          <View style={styles.modeRow}>
            <Pressable
              style={[styles.modeCard, !scheduleOnly && styles.modeCardActive]}
              onPress={() => {
                triggerSubtleFeedback(8);
                setScheduleOnly(false);
              }}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={!scheduleOnly ? colors.primary : colors.textMuted}
              />
              <Text style={[styles.modeTitle, !scheduleOnly && styles.modeTitleActive]}>
                Setiap Saat
              </Text>
              <Text style={styles.modeDesc}>Selalu ditahan kapan pun dibuka</Text>
            </Pressable>

            <Pressable
              style={[styles.modeCard, scheduleOnly && styles.modeCardActive]}
              onPress={() => {
                triggerSubtleFeedback(8);
                setScheduleOnly(true);
              }}
            >
              <Ionicons
                name="flame-outline"
                size={18}
                color={scheduleOnly ? colors.primary : colors.textMuted}
              />
              <Text style={[styles.modeTitle, scheduleOnly && styles.modeTitleActive]}>
                Saat Fokus Saja
              </Text>
              <Text style={styles.modeDesc}>Aktif saat Jadwal / Sesi Fokus jalan</Text>
            </Pressable>
          </View>
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 20,
      gap: 16,
    },
    deleteBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.shieldBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fieldGroup: {
      gap: 8,
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    input: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 11,
      fontSize: 14,
      color: colors.text,
    },
    hintText: {
      fontSize: 11.5,
      color: colors.textMuted,
      lineHeight: 16,
    },
    hintBold: {
      fontWeight: '700',
      color: colors.primary,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    presetChip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetChipSelected: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    presetChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    presetChipTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    modeRow: {
      flexDirection: 'row',
      gap: 10,
    },
    modeCard: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 5,
    },
    modeCardActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    modeTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginTop: 2,
    },
    modeTitleActive: {
      color: colors.primary,
    },
    modeDesc: {
      fontSize: 11,
      color: colors.textMuted,
      lineHeight: 15,
    },
  });
