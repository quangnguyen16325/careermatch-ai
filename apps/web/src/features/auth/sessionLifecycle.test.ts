import { describe, expect, it, vi } from "vitest";
import { endWorkspaceSession } from "./sessionLifecycle";

describe("workspace logout lifecycle", () => {
  it("clears the local session before and after a successful server logout", async () => {
    const clearSession = vi.fn();
    const requestLogout = vi.fn().mockResolvedValue(undefined);

    await expect(endWorkspaceSession(requestLogout, clearSession)).resolves.toBe(true);
    expect(requestLogout).toHaveBeenCalledOnce();
    expect(clearSession).toHaveBeenCalledTimes(2);
  });

  it("clears the local session and reports an unconfirmed logout on API failure", async () => {
    const clearSession = vi.fn();
    const requestLogout = vi.fn().mockRejectedValue(new TypeError("network unavailable"));

    await expect(endWorkspaceSession(requestLogout, clearSession)).resolves.toBe(false);
    expect(clearSession).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight logout when invoked more than once", async () => {
    let finishLogout!: () => void;
    const requestLogout = vi.fn(() => new Promise<void>((resolve) => { finishLogout = resolve; }));
    const clearSession = vi.fn();

    const first = endWorkspaceSession(requestLogout, clearSession);
    const second = endWorkspaceSession(requestLogout, clearSession);
    expect(second).toBe(first);
    expect(requestLogout).toHaveBeenCalledOnce();
    finishLogout();
    await expect(first).resolves.toBe(true);
  });
  it("releases the UI after four seconds while the server request remains pending", async () => {
    vi.useFakeTimers();
    try {
      let finish!: () => void;
      const clear = vi.fn();
      const pending = endWorkspaceSession(
        () => new Promise<void>((resolve) => { finish = resolve; }), clear,
      );
      await vi.advanceTimersByTimeAsync(4000);
      await expect(pending).resolves.toBe(false);
      expect(clear).toHaveBeenCalledTimes(2);
      finish();
      await Promise.resolve();
      await expect(endWorkspaceSession(async () => {}, clear)).resolves.toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

});
