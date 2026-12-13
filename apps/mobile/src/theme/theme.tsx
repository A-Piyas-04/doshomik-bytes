import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { usePrefs } from '@/lib/prefs';
import { palettes, type Palette, type SchemeName } from './tokens';

interface Theme {
  scheme: SchemeName;
  colors: Palette;
}

const ThemeContext = createContext<Theme>({ scheme: 'dark', colors: palettes.dark });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = usePrefs((s) => s.theme);
  const system = useColorScheme();
  const scheme: SchemeName = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const value = useMemo(() => ({ scheme, colors: palettes[scheme] }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = () => useContext(ThemeContext).colors;

/**
 * A subtree drawn in another palette: a paper brief's white card keeps ink text in the dark theme.
 * Everything inside (text, rows, avatars) reads this palette and scheme.
 */
export function ThemeScope({ scheme, colors, children }: { scheme: SchemeName; colors: Palette; children: ReactNode }) {
  const value = useMemo(() => ({ scheme, colors }), [scheme, colors]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
