import { describe, expect, it, vi } from "vitest";
import { consumeTokenFragment, resolveAuthRoute } from "./authRoute";

describe("auth routes and token fragments", () => {
  it.each([
    ["/verify-email", "verify-email"],
    ["/verify-email.html", "verify-email"],
    ["/reset-password", "reset-password"],
    ["/reset-password.html", "reset-password"],
    ["/forgot-password.html", "forgot-password"],
    ["/forgot-password", "forgot-password"],
    ["/resend-verification.html", "resend-verification"],
    ["/resend-verification", "resend-verification"],
    ["/employer.html", "application"],
  ] as const)("resolves %s", (path, expected) => {
    expect(resolveAuthRoute(path)).toBe(expected);
  });

  it("reads the token from the fragment and removes the whole fragment immediately", () => {
    const replaceUrl = vi.fn();
    expect(consumeTokenFragment("#token=abc_123&tracking=discard", "/verify-email", replaceUrl)).toBe("abc_123");
    expect(replaceUrl).toHaveBeenCalledWith("/verify-email");
  });

  it("does not expose or persist an absent token", () => {
    const replaceUrl = vi.fn();
    expect(consumeTokenFragment("", "/reset-password", replaceUrl)).toBeNull();
    expect(replaceUrl).not.toHaveBeenCalled();
  });

  it("preserves the route query while stripping the token fragment", () => {
    const replaceUrl = vi.fn();
    expect(consumeTokenFragment("#token=abc_123", "/reset-password?source=email", replaceUrl)).toBe("abc_123");
    expect(replaceUrl).toHaveBeenCalledWith("/reset-password?source=email");
  });
});
