import { describe, expect, it } from "vitest";
import { getReportStatusChoices } from "./reportStatusChoices";

describe("report status actions supported by the backend DTO", () => {
  it.each([
    ["OPEN", ["REVIEWING", "RESOLVED", "DISMISSED"]],
    ["REVIEWING", ["OPEN", "RESOLVED", "DISMISSED"]],
    ["RESOLVED", ["OPEN", "REVIEWING", "DISMISSED"]],
    ["DISMISSED", ["OPEN", "REVIEWING", "RESOLVED"]],
  ] as const)("offers each supported status except current (%s)", (current, expected) => {
    expect(getReportStatusChoices(current)).toEqual(expected);
  });
});
