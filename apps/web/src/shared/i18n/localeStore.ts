import { useSyncExternalStore } from "react";

export type Locale = "en" | "vi";

export const LOCALE_STORAGE_KEY = "cm-locale";

const listeners = new Set<() => void>();
let initialized = false;
let currentLocale: Locale = "en";

function readStoredLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === "vi" || raw === "en") return raw;
  } catch {
    // Ignore storage access restrictions.
  }
  return "en";
}

function applyLocaleToDocument(locale: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
}

function updateLocale(next: Locale) {
  const changed = currentLocale !== next;
  currentLocale = next;
  applyLocaleToDocument(next);
  if (changed) {
    for (const listener of listeners) {
      listener();
    }
  }
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  currentLocale = readStoredLocale();
  applyLocaleToDocument(currentLocale);

  window.addEventListener("storage", (event) => {
    if (event.key !== LOCALE_STORAGE_KEY && event.key !== null) return;
    updateLocale(readStoredLocale());
  });
}

export function setLocale(locale: Locale) {
  ensureInitialized();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Still switch locale in-memory even if persistence is blocked.
    }
  }
  updateLocale(locale);
}

export function toggleLocale() {
  ensureInitialized();
  setLocale(currentLocale === "en" ? "vi" : "en");
}

export function getLocale(): Locale {
  ensureInitialized();
  return currentLocale;
}

export function subscribeLocale(listener: () => void) {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, () => "en");
}
