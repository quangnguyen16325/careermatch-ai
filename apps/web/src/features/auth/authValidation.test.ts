import { describe, expect, it } from "vitest";
import {
  normalizeEmail,
  validateAccountTokenRequest,
  validateEmail,
  validateLoginRequest,
  validateRecoveryEmailRequest,
  validateResetPasswordRequest,
} from "./authValidation";

describe("auth validation", () => {
  it("normalizes email the same way as the API DTO", () => {
    expect(normalizeEmail("  Employer@Example.COM ")).toBe(
      "employer@example.com",
    );
    expect(validateEmail("employer@example.com")).toBeNull();
  });

  it("rejects empty, malformed and overlong emails", () => {
    expect(validateEmail("  ")).toBe("Vui lòng nhập email.");
    expect(validateEmail("not-an-email")).toBe(
      "Vui lòng nhập email đúng định dạng.",
    );
    expect(validateEmail(`${"a".repeat(246)}@test.com`)).toBe(
      "Email không được dài quá 254 ký tự.",
    );
  });

  it("enforces the backend password length without trimming the password", () => {
    expect(
      validateLoginRequest({ email: "admin@example.com", password: "short" }),
    ).toEqual({ password: "Mật khẩu phải có từ 12 đến 128 ký tự." });
    expect(
      validateLoginRequest({
        email: "admin@example.com",
        password: "123456789012",
      }),
    ).toEqual({});
    expect(
      validateLoginRequest({
        email: "admin@example.com",
        password: "x".repeat(129),
      }),
    ).toEqual({ password: "Mật khẩu phải có từ 12 đến 128 ký tự." });
  });

  it("validates recovery email and account tokens", () => {
    expect(validateRecoveryEmailRequest({ email: "bad" })).toEqual({
      email: "Vui lòng nhập email đúng định dạng.",
    });
    expect(validateAccountTokenRequest({ token: "invalid" })).toEqual({
      token: "Liên kết không hợp lệ hoặc đã hết hạn.",
    });
    expect(validateAccountTokenRequest({ token: "a".repeat(43) })).toEqual({});
    expect(validateAccountTokenRequest({ token: "a".repeat(42) + "." })).toEqual({
      token: "Liên kết không hợp lệ hoặc đã hết hạn.",
    });
  });

  it("validates reset password token and password together", () => {
    expect(
      validateResetPasswordRequest({ token: "bad", newPassword: "short" }),
    ).toEqual({
      token: "Liên kết không hợp lệ hoặc đã hết hạn.",
      password: "Mật khẩu phải có từ 12 đến 128 ký tự.",
    });
  });
});
