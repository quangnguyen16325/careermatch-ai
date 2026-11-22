import { describe, expect, it } from "vitest";
import { ShortlistActionGate } from "./shortlistActionGate";

describe("ShortlistActionGate", () => {
  it("blocks a second in-flight action for the same application", async () => {
    const gate = new ShortlistActionGate();
    let resolveAction!: (value: string) => void;
    const action = gate.run(
      "application-1",
      () => new Promise<string>((resolve) => (resolveAction = resolve)),
    );

    expect(gate.isPending("application-1")).toBe(true);
    await expect(
      gate.run("application-1", async () => "duplicate"),
    ).resolves.toBeNull();
    resolveAction("saved-preview");
    await expect(action).resolves.toBe("saved-preview");
    expect(gate.isPending("application-1")).toBe(false);
  });

  it("allows retry after a failed action and isolates other applications", async () => {
    const gate = new ShortlistActionGate();
    await expect(
      gate.run("application-1", async () => {
        throw new Error("temporary failure");
      }),
    ).rejects.toThrow("temporary failure");
    await expect(gate.run("application-1", async () => "retry")).resolves.toBe(
      "retry",
    );
    await expect(gate.run("application-2", async () => "other")).resolves.toBe(
      "other",
    );
  });
});
