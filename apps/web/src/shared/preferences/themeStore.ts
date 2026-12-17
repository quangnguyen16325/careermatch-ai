import { useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "color-scheme";

type ThemeSnapshot = {
  preference: ThemePreference;
  systemTheme: ResolvedTheme;
  resolvedTheme: ResolvedTheme;
};

const listeners = new Set<() => void>();
let initialized = false;
let currentSnapshot: ThemeSnapshot = {
  preference: "system",
  systemTheme: "light",
  resolvedTheme: "light",
};

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
  return "system";
}

function readSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveTheme(
  preference: ThemePreference,
  systemTheme: ResolvedTheme,
): ResolvedTheme {
  return preference === "system" ? systemTheme : preference;
}

function applyThemeToDocument(snapshot: ThemeSnapshot) {
  if (typeof document === "undefined") return;
  const metaContent =
    snapshot.preference === "system" ? "light dark" : snapshot.preference;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head?.appendChild(meta);
  }
  meta.content = metaContent;

  const root = document.documentElement;
  if (snapshot.preference === "light" || snapshot.preference === "dark") {
    root.dataset.theme = snapshot.preference;
  } else {
    delete root.dataset.theme;
  }

  const themeColorMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (themeColorMeta) {
    themeColorMeta.content =
      snapshot.resolvedTheme === "dark" ? "#0b1120" : "#f4f6fb";
  }
}

function updateSnapshot(next: ThemeSnapshot, apply = true) {
  const changed =
    currentSnapshot.preference !== next.preference ||
    currentSnapshot.systemTheme !== next.systemTheme ||
    currentSnapshot.resolvedTheme !== next.resolvedTheme;

  currentSnapshot = next;
  if (apply) {
    applyThemeToDocument(next);
  }
  if (changed) {
    for (const listener of listeners) {
      listener();
    }
  }
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const preference = readStoredPreference();
  const systemTheme = readSystemTheme();
  currentSnapshot = {
    preference,
    systemTheme,
    resolvedTheme: resolveTheme(preference, systemTheme),
  };
  applyThemeToDocument(currentSnapshot);

  if (typeof window.matchMedia === "function") {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = (event: MediaQueryListEvent) => {
      // Keep any explicit stored override intact when system scheme changes.
      const nextSystem: ResolvedTheme = event.matches ? "dark" : "light";
      updateSnapshot({
        preference: currentSnapshot.preference,
        systemTheme: nextSystem,
        resolvedTheme: resolveTheme(currentSnapshot.preference, nextSystem),
      });
    };
    media.addEventListener("change", onSystemChange);
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const nextPref = readStoredPreference();
    const nextSystem = readSystemTheme();
    updateSnapshot({
      preference: nextPref,
      systemTheme: nextSystem,
      resolvedTheme: resolveTheme(nextPref, nextSystem),
    });
  });
}

export function setThemePreference(preference: ThemePreference) {
  ensureInitialized();
  if (typeof window !== "undefined") {
    try {
      if (preference === "system") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, preference);
      }
    } catch {
      // Still apply theme visually even when storage is blocked.
    }
  }
  const systemTheme = readSystemTheme();
  updateSnapshot({
    preference,
    systemTheme,
    resolvedTheme: resolveTheme(preference, systemTheme),
  });
}

/**
 * Smart 2-state toggle:
 * Switches to the opposite of the currently rendered theme.
 * If the target matches the OS preference, removes the stored override
 * so the site cleanly follows system preferences again.
 */
export function toggleTheme() {
  ensureInitialized();
  const systemTheme = readSystemTheme();
  const rendered = resolveTheme(currentSnapshot.preference, systemTheme);
  const target: ResolvedTheme = rendered === "dark" ? "light" : "dark";
  setThemePreference(target === systemTheme ? "system" : target);
}

export function getThemeSnapshot(): ThemeSnapshot {
  ensureInitialized();
  return currentSnapshot;
}

export function subscribeTheme(listener: () => void) {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme() {
  const snapshot = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => ({
      preference: "system" as const,
      systemTheme: "light" as const,
      resolvedTheme: "light" as const,
    }),
  );

  return {
    ...snapshot,
    setPreference: setThemePreference,
    toggleTheme,
  };
}
