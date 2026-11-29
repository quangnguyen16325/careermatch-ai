import { describe, expect, it } from "vitest";
import { translate, translations } from "./translations";

describe("i18n translations", () => {
  it("provides Vietnamese translations for every English dictionary key", () => {
    const enKeys = Object.keys(translations.en).sort();
    const viKeys = Object.keys(translations.vi).sort();
    expect(viKeys).toEqual(enKeys);
  });

  it("translates keys in both en and vi locales", () => {
    expect(translate("en", "student.nav.profile")).toBe("My profile");
    expect(translate("vi", "student.nav.profile")).toBe("Hồ sơ của tôi");
    expect(translate("en", "common.signOut")).toBe("Sign out");
    expect(translate("vi", "common.signOut")).toBe("Đăng xuất");
  });
});
