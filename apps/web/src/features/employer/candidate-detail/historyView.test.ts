import { describe, expect, it } from "vitest";
import { getHistoryItems } from "./historyView";

describe("getHistoryItems", () => {
  it("presents available history without inventing missing actor or reason", () => {
    expect(
      getHistoryItems([
        {
          id: "event-1",
          status: "SUBMITTED",
          changedAt: null,
          actorLabel: null,
          reason: "  ",
        },
      ]),
    ).toEqual([
      {
        id: "event-1",
        status: "SUBMITTED",
        time: "Time unavailable",
        actor: "Actor not provided",
        reason: "Reason not provided",
      },
    ]);
  });

  it("handles an empty or absent history list", () => {
    expect(getHistoryItems([])).toEqual([]);
    expect(getHistoryItems(undefined)).toEqual([]);
  });

  it("does not render an invalid timestamp as a valid date", () => {
    expect(
      getHistoryItems([
        {
          id: "event-2",
          status: "REVIEWING",
          changedAt: "not-a-date",
          actorLabel: "Employer",
          reason: null,
        },
      ])[0],
    ).toMatchObject({ time: "Time unavailable", actor: "Employer" });
  });
});
