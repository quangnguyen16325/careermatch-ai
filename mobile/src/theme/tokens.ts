export type ThemeMode = "light" | "dark";

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  ai: string;
  aiSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  white: string;
}

export const LIGHT_THEME: ThemePalette = {
  mode: "light",
  bg: "#f8fafc",
  surface: "#ffffff",
  surfaceElevated: "#f1f5f9",
  border: "#e2e8f0",
  ink: "#0f172a",
  muted: "#64748b",
  accent: "#0f766e",
  accentSoft: "#ccfbf1",
  ai: "#4f46e5",
  aiSoft: "#eef2ff",
  success: "#059669",
  successSoft: "#d1fae5",
  warning: "#d97706",
  warningSoft: "#fef3c7",
  danger: "#dc2626",
  dangerSoft: "#fee2e2",
  white: "#ffffff",
};

export const DARK_THEME: ThemePalette = {
  mode: "dark",
  bg: "#0b1120",
  surface: "#111827",
  surfaceElevated: "#1e293b",
  border: "#273449",
  ink: "#f8fafc",
  muted: "#94a3b8",
  accent: "#14b8a6",
  accentSoft: "#134e4a",
  ai: "#818cf8",
  aiSoft: "#1e1b4b",
  success: "#34d399",
  successSoft: "#064e3b",
  warning: "#fbbf24",
  warningSoft: "#451a03",
  danger: "#f87171",
  dangerSoft: "#450a0a",
  white: "#ffffff",
};

export const SPACING = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28,
} as const;

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 18,
  full: 999,
} as const;
