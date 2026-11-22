import { describe, expect, it } from "vitest";
import { getMatchScoreLabel } from "./matchExplanationView";

describe("match explanation display values", () => {
  it("distinguishes a score of zero from a score that is absent", () => {
    expect(getMatchScoreLabel(0)).toBe("Provided score: 0%");
    expect(getMatchScoreLabel(null)).toBe("Score unavailable");
  });

  it("does not display non-finite scores", () => {
    expect(getMatchScoreLabel(Number.NaN)).toBe("Score unavailable");
  });
});
