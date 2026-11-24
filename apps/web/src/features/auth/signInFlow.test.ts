import { describe, expect, it, vi } from "vitest";
import { completeSignIn, requestedSignInWorkspace } from "./signInFlow";

const credentials = {
  email: "person@example.com",
  password: "a-secure-password",
};

describe("sign-in flow", () => {
  it("accepts Student, Employer or Admin workspace hint", () => {
    expect(requestedSignInWorkspace("?workspace=employer")).toBe("EMPLOYER");
    expect(requestedSignInWorkspace("?workspace=ADMIN")).toBe("ADMIN");
    expect(requestedSignInWorkspace("?workspace=student")).toBe("STUDENT");
    expect(
      requestedSignInWorkspace("?workspace=admin&returnTo=https://evil.test"),
    ).toBe("ADMIN");
  });

  it.each([
    ["EMPLOYER", "/employer.html"],
    ["STUDENT", "/student.html"],
    ["ADMIN", "/admin.html"],
  ])(
    "routes the verified %s role to its workspace",
    async (role, destination) => {
      const authenticate = vi
        .fn()
        .mockResolvedValue({ user: { role: "STUDENT" } });
      const clearSession = vi.fn();
      const readSession = vi
        .fn()
        .mockResolvedValue({ status: "authenticated", role });

      await expect(
        completeSignIn(credentials, null, {
          authenticate,
          clearSession,
          readSession,
        }),
      ).resolves.toEqual({ status: "ready", destination });
      expect(clearSession).toHaveBeenCalledOnce();
      expect(readSession).toHaveBeenCalledOnce();
    },
  );

  it("rejects a role that does not match the requested workspace", async () => {
    await expect(
      completeSignIn(credentials, "ADMIN", {
        authenticate: vi.fn(),
        clearSession: vi.fn(),
        readSession: vi
          .fn()
          .mockResolvedValue({ status: "authenticated", role: "EMPLOYER" }),
      }),
    ).resolves.toEqual({ status: "forbidden" });
  });

  it("denies unknown roles without choosing a fallback workspace", async () => {
    for (const role of ["UNKNOWN"]) {
      await expect(
        completeSignIn(credentials, null, {
          authenticate: vi.fn(),
          clearSession: vi.fn(),
          readSession: vi
            .fn()
            .mockResolvedValue({ status: "authenticated", role }),
        }),
      ).resolves.toEqual({ status: "forbidden" });
    }
  });

  it("preserves unauthenticated and unavailable session outcomes", async () => {
    for (const status of ["unauthenticated", "unavailable"] as const) {
      await expect(
        completeSignIn(credentials, null, {
          authenticate: vi.fn(),
          clearSession: vi.fn(),
          readSession: vi.fn().mockResolvedValue({ status }),
        }),
      ).resolves.toEqual({ status });
    }
  });
});
