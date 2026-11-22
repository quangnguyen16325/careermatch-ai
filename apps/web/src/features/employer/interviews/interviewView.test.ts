import { describe, expect, it } from "vitest";
import { formatInterviewSchedule, toScheduleIsoValue } from "./interviewView";

describe("interview schedule presentation", () => {
  it("converts a local datetime using the runtime browser timezone", () => {
    const localValue = "2026-12-01T09:30";
    expect(toScheduleIsoValue(localValue)).toBe(
      new Date(localValue).toISOString(),
    );
  });

  it("rejects empty and malformed datetime values", () => {
    expect(toScheduleIsoValue("")).toBeNull();
    expect(toScheduleIsoValue("not-a-date")).toBeNull();
  });

  it("handles malformed persisted schedule data without displaying Invalid Date", () => {
    expect(formatInterviewSchedule("bad-value")).toBe("Schedule unavailable");
  });
});
