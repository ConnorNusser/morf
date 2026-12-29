import { storageService } from '@/lib/storage/storage';
import { ActiveTheme, resolveTheme, Theme, themes } from '@/lib/ui/theme';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

interface ThemeContextType {
  currentTheme: Theme;
  currentThemeLevel: ActiveTheme;
  themes: typeof themes;
  setThemeLevel: (level: ActiveTheme) => void;
  /** Lifter's overall percentile — last known, for anything that follows the tier. */
  userPercentile: number;
  setUserPercentile: (p: number) => void;
  /** Background wash on/off (Profile → Themes). */
  gradientEnabled: boolean;
  setGradientEnabled: (on: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentThemeLevel, setCurrentThemeLevel] = useState<ActiveTheme>('beginner');
  const [userPercentile, setUserPercentileState] = useState(0);
  const [gradientEnabled, setGradientEnabledState] = useState(true);

  useEffect(() => {
    const loadThemePreference = async () => {
      const savedTheme = await storageService.getThemePreference();
      setCurrentThemeLevel(resolveTheme(savedTheme));
      setUserPercentileState(await storageService.getLastOverallPercentile());
      setGradientEnabledState(await storageService.getGradientEnabled());
    };
    loadThemePreference();
  }, []);

  const setThemeLevel = useCallback(async (level: ActiveTheme) => {
    setCurrentThemeLevel(level);
    await storageService.saveThemePreference(level);
  }, []);

  const setUserPercentile = useCallback((p: number) => {
    const v = Math.max(0, Math.round(p));
    setUserPercentileState(prev => (prev === v ? prev : v));
    storageService.setLastOverallPercentile(v);
  }, []);

  const setGradientEnabled = useCallback((on: boolean) => {
    setGradientEnabledState(on);
    storageService.setGradientEnabled(on);
  }, []);

  const currentTheme = themes[currentThemeLevel];

  const value = useMemo(() => ({
    currentTheme,
    currentThemeLevel,
    themes,
    setThemeLevel,
    userPercentile,
    setUserPercentile,
    gradientEnabled,
    setGradientEnabled,
  }), [currentTheme, currentThemeLevel, setThemeLevel, userPercentile, setUserPercentile, gradientEnabled, setGradientEnabled]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
} 