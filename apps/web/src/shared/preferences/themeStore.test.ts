import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getThemeSnapshot,
  setThemePreference,
  THEME_STORAGE_KEY,
  toggleTheme,
} from "./themeStore";

describe("themeStore", () => {
  const storage = new Map<string, string>();
  let systemDark = false;

  beforeEach(() => {
    storage.clear();
    systemDark = false;
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, val: string) => {
          storage.set(key, val);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
      },
      matchMedia: () => ({
        matches: systemDark,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
      addEventListener: () => {},
    });

    const meta = { name: "color-scheme", content: "light dark" };
    const root: { dataset: Record<string, string> } = { dataset: {} };
    vi.stubGlobal("document", {
      documentElement: root,
      head: { appendChild: () => {} },
      querySelector: (selector: string) =>
        selector === 'meta[name="color-scheme"]' ? meta : null,
      createElement: () => ({ name: "", content: "" }),
    });
    setThemePreference("system");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to system preference and updates meta color-scheme", () => {
    setThemePreference("system");
    expect(getThemeSnapshot().preference).toBe("system");
    expect(storage.has(THEME_STORAGE_KEY)).toBe(false);
  });

  it("stores explicit dark override and removes override when toggling back to match system", () => {
    setThemePreference("system");
    toggleTheme();
    expect(getThemeSnapshot().preference).toBe("dark");
    expect(getThemeSnapshot().resolvedTheme).toBe("dark");
    expect(storage.get(THEME_STORAGE_KEY)).toBe("dark");

    toggleTheme();
    expect(getThemeSnapshot().preference).toBe("system");
    expect(getThemeSnapshot().resolvedTheme).toBe("light");
    expect(storage.has(THEME_STORAGE_KEY)).toBe(false);
  });
});
