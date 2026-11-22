import { describe, expect, it } from "vitest";
import { SubmissionGate } from "./submissionGate";

describe("SubmissionGate", () => {
  it("blocks duplicate submissions while an action is pending", async () => {
    const gate = new SubmissionGate();
    let finish!: () => void;
    const first = gate.run(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    await expect(gate.run(async () => "duplicate")).resolves.toBeNull();
    finish();
    await first;
  });

  it("allows a retry after a failed action", async () => {
    const gate = new SubmissionGate();
    await expect(
      gate.run(async () => {
        throw new Error("failure");
      }),
    ).rejects.toThrow("failure");
    await expect(gate.run(async () => "retry")).resolves.toBe("retry");
  });
});
