import { useUiCopy } from "../../shared/i18n/uiCopy";
import { MoonStars, Sun } from "@phosphor-icons/react";
import { useI18n } from "../../shared/i18n";
import { useTheme } from "../../shared/preferences/themeStore";

type PreferencesControlsProps = {
  compact?: boolean;
  className?: string;
};

/**
 * Shared Language (EN / VI) segmented switcher + Smart Theme (Light / Dark) toggle.
 * Uses semantic CSS tokens so it blends into Student, Employer, Admin, Auth & Home headers.
 */
export function PreferencesControls({
  compact = false,
  className = "",
}: PreferencesControlsProps) {
  const ui = useUiCopy();
  const { locale, setLocale, t } = useI18n();
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <div
      className={`cm-prefs-bar ${compact ? "cm-prefs-bar--compact" : ""} ${className}`}
      role="group"
      aria-label={t("prefs.lang.label")}
    >
      <div
        className="cm-lang-switch"
        role="group"
        aria-label={t("prefs.lang.label")}
      >
        <button
          type="button"
          className="cm-lang-switch__btn"
          aria-pressed={locale === "en"}
          aria-label={t("prefs.lang.switchToEn")}
          title="English"
          onClick={() => setLocale("en")}
        >
          EN
        </button>
        <button
          type="button"
          className="cm-lang-switch__btn"
          aria-pressed={locale === "vi"}
          aria-label={t("prefs.lang.switchToVi")}
          title={ui("Tiếng Việt")}
          onClick={() => setLocale("vi")}
        >
          VI
        </button>
      </div>

      <button
        type="button"
        className="cm-theme-toggle"
        onClick={toggleTheme}
        aria-label={isDark ? t("prefs.theme.toLight") : t("prefs.theme.toDark")}
        title={isDark ? t("prefs.theme.toLight") : t("prefs.theme.toDark")}
        data-resolved-theme={resolvedTheme}
      >
        <span className="cm-theme-toggle__icon" aria-hidden="true">
          {isDark ? (
            <Sun size={17} weight="duotone" />
          ) : (
            <MoonStars size={17} weight="duotone" />
          )}
        </span>
        {!compact ? (
          <span className="cm-theme-toggle__label">
            {isDark ? t("prefs.theme.light") : t("prefs.theme.dark")}
          </span>
        ) : null}
      </button>
    </div>
  );
}
