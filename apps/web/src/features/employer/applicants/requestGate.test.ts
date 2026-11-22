import { describe, expect, it } from "vitest";
import { LatestRequestGate } from "./requestGate";

describe("LatestRequestGate", () => {
  it("ignores an earlier response after a newer request starts", () => {
    const gate = new LatestRequestGate();
    const first = gate.begin();
    const second = gate.begin();
    expect(gate.isCurrent(first)).toBe(false);
    expect(gate.isCurrent(second)).toBe(true);
  });

  it("invalidates outstanding responses when the view unmounts", () => {
    const gate = new LatestRequestGate();
    const request = gate.begin();
    gate.invalidate();
    expect(gate.isCurrent(request)).toBe(false);
  });
});
