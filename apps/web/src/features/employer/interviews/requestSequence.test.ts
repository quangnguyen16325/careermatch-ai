import { describe, expect, it } from "vitest";
import { InterviewRequestSequence } from "./requestSequence";

describe("InterviewRequestSequence", () => {
  it("ignores an older load after a newer load starts", () => {
    const sequence = new InterviewRequestSequence();
    const older = sequence.begin();
    const newer = sequence.begin();
    expect(sequence.isCurrent(older)).toBe(false);
    expect(sequence.isCurrent(newer)).toBe(true);
  });

  it("invalidates outstanding reads during cleanup", () => {
    const sequence = new InterviewRequestSequence();
    const pending = sequence.begin();
    sequence.invalidate();
    expect(sequence.isCurrent(pending)).toBe(false);
  });
});
