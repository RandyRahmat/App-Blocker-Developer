export type ActiveTheme = 'light' | 'dark' | 'oled';

export type AccentPaletteId =
  | 'teal'
  | 'sky'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'rose'
  | 'orange'
  | 'slate';

export const DEFAULT_ACCENT_ID: AccentPaletteId = 'teal';

export interface AccentPaletteOption {
  id: AccentPaletteId;
  label: string;
  light: { primary: string; primaryLight: string };
  dark: { primary: string; primaryLight: string };
  oled: { primary: string; primaryLight: string };
}

export const ACCENT_PALETTES: AccentPaletteOption[] = [
  {
    id: 'teal',
    label: 'Tosca',
    light: { primary: '#0F766E', primaryLight: '#CCFBF1' },
    dark: { primary: '#14B8A6', primaryLight: '#134E4A' },
    oled: { primary: '#14B8A6', primaryLight: '#0D3330' },
  },
  {
    id: 'indigo',
    label: 'Indigo',
    light: { primary: '#4F46E5', primaryLight: '#E0E7FF' },
    dark: { primary: '#6366F1', primaryLight: '#312E81' },
    oled: { primary: '#6366F1', primaryLight: '#1E1B4B' },
  },
  {
    id: 'sky',
    label: 'Biru Langit',
    light: { primary: '#0369A1', primaryLight: '#E0F2FE' },
    dark: { primary: '#0EA5E9', primaryLight: '#0C4A6E' },
    oled: { primary: '#0EA5E9', primaryLight: '#082F49' },
  },
  {
    id: 'blue',
    label: 'Biru',
    light: { primary: '#1D4ED8', primaryLight: '#DBEAFE' },
    dark: { primary: '#3B82F6', primaryLight: '#1E3A8A' },
    oled: { primary: '#3B82F6', primaryLight: '#172554' },
  },
  {
    id: 'purple',
    label: 'Ungu',
    light: { primary: '#7C3AED', primaryLight: '#EDE9FE' },
    dark: { primary: '#8B5CF6', primaryLight: '#4C1D95' },
    oled: { primary: '#8B5CF6', primaryLight: '#2E1065' },
  },
  {
    id: 'rose',
    label: 'Merah Muda',
    light: { primary: '#E11D48', primaryLight: '#FFE4E6' },
    dark: { primary: '#F43F5E', primaryLight: '#881337' },
    oled: { primary: '#F43F5E', primaryLight: '#4C0519' },
  },
  {
    id: 'orange',
    label: 'Oranye',
    light: { primary: '#EA580C', primaryLight: '#FFEDD5' },
    dark: { primary: '#F97316', primaryLight: '#7C2D12' },
    oled: { primary: '#F97316', primaryLight: '#431407' },
  },
  {
    id: 'slate',
    label: 'Monokrom',
    light: { primary: '#334155', primaryLight: '#E2E8F0' },
    dark: { primary: '#64748B', primaryLight: '#1E293B' },
    oled: { primary: '#64748B', primaryLight: '#18181B' },
  },
];

export function isValidAccentPaletteId(value: unknown): value is AccentPaletteId {
  return typeof value === 'string' && ACCENT_PALETTES.some((item) => item.id === value);
}

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  primary: string;
  primaryLight: string;
  text: string;
  textMuted: string;
  border: string;
  safe: string;
  safeBg: string;
  warning: string;
  warningBg: string;
  shield: string;
  shieldBg: string;
  neutral: string;
  neutralBg: string;
  backdrop: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F4F7F6',
  surface: '#FFFFFF',
  surfaceElevated: '#F8FAFC',
  primary: '#0F766E',
  primaryLight: '#CCFBF1',
  text: '#0F172A',
  textMuted: '#64748B',
  border: '#E2E8F0',
  safe: '#16A34A',
  safeBg: '#DCFCE7',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  shield: '#DC2626',
  shieldBg: '#FEE2E2',
  neutral: '#64748B',
  neutralBg: '#F1F5F9',
  backdrop: 'rgba(15, 23, 42, 0.45)',
};

export const DARK_COLORS: ThemeColors = {
  background: '#0A121E',
  surface: '#131F31',
  surfaceElevated: '#1B2A40',
  primary: '#14B8A6',
  primaryLight: '#134E4A',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  border: '#25354B',
  safe: '#4ADE80',
  safeBg: 'rgba(34, 197, 94, 0.18)',
  warning: '#FBBF24',
  warningBg: 'rgba(251, 191, 36, 0.18)',
  shield: '#F87171',
  shieldBg: 'rgba(248, 113, 113, 0.18)',
  neutral: '#CBD5E1',
  neutralBg: 'rgba(148, 163, 184, 0.16)',
  backdrop: 'rgba(2, 6, 23, 0.74)',
};

export const OLED_COLORS: ThemeColors = {
  background: '#000000',
  surface: '#0A0B0D',
  surfaceElevated: '#131519',
  primary: '#14B8A6',
  primaryLight: '#0D3330',
  text: '#FFFFFF',
  textMuted: '#9CA3AF',
  border: '#22252B',
  safe: '#4ADE80',
  safeBg: 'rgba(34, 197, 94, 0.16)',
  warning: '#FBBF24',
  warningBg: 'rgba(251, 191, 36, 0.16)',
  shield: '#F87171',
  shieldBg: 'rgba(248, 113, 113, 0.16)',
  neutral: '#D1D5DB',
  neutralBg: 'rgba(156, 163, 175, 0.16)',
  backdrop: 'rgba(0, 0, 0, 0.84)',
};

const BASE_THEME_COLORS: Record<ActiveTheme, ThemeColors> = {
  light: LIGHT_COLORS,
  dark: DARK_COLORS,
  oled: OLED_COLORS,
};

export function getThemeColors(theme: ActiveTheme, accentId: AccentPaletteId): ThemeColors {
  const base = BASE_THEME_COLORS[theme];
  const palette = ACCENT_PALETTES.find((item) => item.id === accentId) ?? ACCENT_PALETTES[0];
  const accent = palette[theme];
  return {
    ...base,
    primary: accent.primary,
    primaryLight: accent.primaryLight,
  };
}
