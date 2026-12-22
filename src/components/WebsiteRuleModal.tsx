import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { NewWebsiteRuleInput, WebsiteMatchType, WebsiteRule } from '../types/blocker';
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

const MATCH_OPTIONS: {
  key: WebsiteMatchType;
  label: string;
  desc: string;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: 'domain',
    label: 'Domain',
    desc: 'Blokir seluruh domain & semua halamannya (contoh: reddit.com)',
    placeholder: 'Contoh: reddit.com',
    icon: 'globe-outline',
  },
  {
    key: 'starting',
    label: 'Starting URL',
    desc: 'Blokir URL yang berawalan alamat ini (contoh: youtube.com/shorts)',
    placeholder: 'Contoh: youtube.com/shorts',
    icon: 'git-branch-outline',
  },
  {
    key: 'exact',
    label: 'Exact URL',
    desc: 'Blokir hanya alamat yang persis sama (contoh: instagram.com/explore)',
    placeholder: 'Contoh: instagram.com/explore',
    icon: 'locate-outline',
  },
];

function normalizePatternPreview(raw: string, matchType: WebsiteMatchType): string {
  const noScheme = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^(www\.|m\.|mobile\.)/, '')
    .replace(/#.*$/, '');

  if (matchType === 'domain') {
    return noScheme.split('/')[0].split('?')[0].replace(/:\d+$/, '').replace(/\.+$/, '');
  }
  const qIdx = noScheme.indexOf('?');
  if (qIdx >= 0) {
    const pathPart = noScheme.slice(0, qIdx).replace(/\/+$/, '');
    const queryPart = noScheme.slice(qIdx);
    return `${pathPart}${queryPart}`;
  }
  return noScheme.replace(/\/+$/, '');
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
  const [matchType, setMatchType] = useState<WebsiteMatchType>('domain');

  useEffect(() => {
    if (!visible) return;
    if (editingRule) {
      setPattern(editingRule.pattern);
      setMatchType(
        editingRule.matchType ?? (editingRule.pattern.includes('/') ? 'starting' : 'domain'),
      );
      return;
    }
    setPattern('');
    setMatchType('domain');
  }, [visible, editingRule]);

  const normalized = normalizePatternPreview(pattern, matchType);
  const canSave = normalized.includes('.') && normalized.length >= 3;
  const activeOption = MATCH_OPTIONS.find((opt) => opt.key === matchType) ?? MATCH_OPTIONS[0];

  const handleSave = () => {
    if (!canSave) return;
    onSave(
      {
        pattern: normalized,
        label: normalized,
        matchType,
        scheduleOnly: false,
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
      subtitle="Blokir mutlak di semua browser terinstal (penjadwalan diatur lewat tab Jadwal)"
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
          <Text style={styles.label}>Tipe Pemblokiran</Text>
          <View style={styles.matchRow}>
            {MATCH_OPTIONS.map((opt) => {
              const selected = matchType === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  style={[styles.matchChip, selected && styles.matchChipActive]}
                  onPress={() => {
                    triggerSubtleFeedback(8);
                    setMatchType(opt.key);
                  }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={14}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                  <Text style={[styles.matchChipText, selected && styles.matchChipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hintText}>{activeOption.desc}</Text>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Alamat Website</Text>
          <TextInput
            value={pattern}
            onChangeText={setPattern}
            placeholder={activeOption.placeholder}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            style={styles.input}
          />
          {normalized.length > 0 ? (
            <Text style={styles.hintText}>
              Target ({activeOption.label}): <Text style={styles.hintBold}>{normalized}</Text>
            </Text>
          ) : (
            <Text style={styles.hintText}>
              {matchType === 'exact'
                ? 'Query ?utm/... diabaikan otomatis kecuali kamu menulis tanda ? pada target.'
                : 'Untuk blokir berdasarkan jam tertentu, pilih website ini di tab Jadwal.'}
            </Text>
          )}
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
    matchRow: {
      flexDirection: 'row',
      gap: 7,
    },
    matchChip: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 9,
      paddingHorizontal: 6,
      borderRadius: 11,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    matchChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    matchChipText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    matchChipTextActive: {
      color: colors.primary,
      fontWeight: '700',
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
  });
