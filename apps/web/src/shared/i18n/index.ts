import { useCallback } from "react";
import {
  getLocale,
  setLocale,
  toggleLocale,
  useLocale,
  type Locale,
} from "./localeStore";
import { translate, type TranslationKey } from "./translations";

export { getLocale, setLocale, toggleLocale, useLocale };
export type { Locale, TranslationKey };

export function useI18n() {
  const locale = useLocale();

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    [locale],
  );

  const tx = useCallback(
    <T = string>(en: T, vi: T): T => (locale === "vi" ? vi : en),
    [locale],
  );

  return {
    locale,
    setLocale,
    toggleLocale,
    t,
    tx,
    isVi: locale === "vi",
  };
}
