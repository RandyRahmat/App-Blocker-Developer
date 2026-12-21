import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import {
  AccentPaletteId,
  ActiveTheme,
  DEFAULT_ACCENT_ID,
  getThemeColors,
  isValidAccentPaletteId,
  LIGHT_COLORS,
  ThemeColors,
} from '../constants/theme';

export type { AccentPaletteId, ActiveTheme } from '../constants/theme';
export type ThemePreference = 'system' | ActiveTheme;

const THEME_STORAGE_KEY = '@app_blocker_theme_v1';
const ACCENT_STORAGE_KEY = '@app_blocker_accent_v1';

const NEXT_THEME: Record<ActiveTheme, ActiveTheme> = {
  light: 'dark',
  dark: 'oled',
  oled: 'light',
};

interface ThemeContextValue {
  preference: ThemePreference;
  activeTheme: ActiveTheme;
  accentId: AccentPaletteId;
  isDark: boolean;
  colors: ThemeColors;
  setTheme: (theme: ActiveTheme) => void;
  setAccent: (accent: AccentPaletteId) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'system',
  activeTheme: 'light',
  accentId: DEFAULT_ACCENT_ID,
  isDark: false,
  colors: LIGHT_COLORS,
  setTheme: () => {},
  setAccent: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [accentId, setAccentId] = useState<AccentPaletteId>(DEFAULT_ACCENT_ID);

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(THEME_STORAGE_KEY),
      AsyncStorage.getItem(ACCENT_STORAGE_KEY),
    ]).then(([savedTheme, savedAccent]) => {
      if (!active) return;
      if (
        savedTheme === 'light' ||
        savedTheme === 'dark' ||
        savedTheme === 'oled' ||
        savedTheme === 'system'
      ) {
        setPreference(savedTheme);
      }
      if (isValidAccentPaletteId(savedAccent)) {
        setAccentId(savedAccent);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activeTheme: ActiveTheme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const isDark = activeTheme === 'dark' || activeTheme === 'oled';

  const setTheme = useCallback((next: ActiveTheme) => {
    setPreference(next);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, next);
  }, []);

  const setAccent = useCallback((next: AccentPaletteId) => {
    setAccentId(next);
    void AsyncStorage.setItem(ACCENT_STORAGE_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(NEXT_THEME[activeTheme]);
  }, [activeTheme, setTheme]);

  const colors = useMemo(
    () => getThemeColors(activeTheme, accentId),
    [activeTheme, accentId],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      activeTheme,
      accentId,
      isDark,
      colors,
      setTheme,
      setAccent,
      toggleTheme,
    }),
    [preference, activeTheme, accentId, isDark, colors, setTheme, setAccent, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
