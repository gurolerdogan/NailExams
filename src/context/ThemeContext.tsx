import React, { createContext, useContext, useMemo } from 'react';
import { defaultTheme } from '../themes';
import type { Theme } from '../themes';

/**
 * One look since build 13. The old choice (NE_THEME_V1 on the device) is no longer read, so a phone
 * that had Neon or Dark Terminal simply opens in the new look.
 */
const ThemeContext = createContext<{ theme: Theme } | undefined>(undefined);

export function useTheme(): { theme: Theme } {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo(() => ({ theme: defaultTheme }), []);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
