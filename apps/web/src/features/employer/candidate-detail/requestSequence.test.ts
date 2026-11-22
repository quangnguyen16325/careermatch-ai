import { describe, expect, it } from "vitest";
import { RequestSequence } from "./requestSequence";

describe("RequestSequence", () => {
  it("marks older responses stale when a newer request starts", () => {
    const sequence = new RequestSequence();
    const older = sequence.begin();
    const newer = sequence.begin();
    expect(sequence.isCurrent(older)).toBe(false);
    expect(sequence.isCurrent(newer)).toBe(true);
  });

  it("invalidates pending work when its owner unmounts", () => {
    const sequence = new RequestSequence();
    const request = sequence.begin();
    sequence.invalidate();
    expect(sequence.isCurrent(request)).toBe(false);
  });
});
