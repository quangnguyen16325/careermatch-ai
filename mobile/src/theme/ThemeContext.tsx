import React, { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import { DARK_THEME, LIGHT_THEME, type ThemeMode, type ThemePalette } from "./tokens";

interface ThemeContextValue {
  theme: ThemePalette;
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(
    systemScheme === "dark" ? "dark" : "light",
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      theme: mode === "dark" ? DARK_THEME : LIGHT_THEME,
      setMode,
      toggleTheme: () => setMode((prev) => (prev === "dark" ? "light" : "dark")),
    }),
    [mode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
