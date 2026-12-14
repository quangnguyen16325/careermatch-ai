import { describe, expect, it } from "vitest";
import {
  MAX_COMPARE_JOBS,
  toggleCompareSelection,
  type CompareJobItem,
} from "./CompareContext";

const makeJob = (id: string): CompareJobItem => ({
  id,
  title: `Job ${id}`,
  companyName: "Acme",
});

describe("toggleCompareSelection", () => {
  it("adds, removes, and caps selection at MAX_COMPARE_JOBS (3)", () => {
    let list: CompareJobItem[] = [];
    list = toggleCompareSelection(list, makeJob("1"));
    list = toggleCompareSelection(list, makeJob("2"));
    list = toggleCompareSelection(list, makeJob("3"));
    expect(list.map((j) => j.id)).toEqual(["1", "2", "3"]);

    // 4th job is ignored when full
    list = toggleCompareSelection(list, makeJob("4"));
    expect(list).toHaveLength(MAX_COMPARE_JOBS);

    // Toggling an existing job removes it
    list = toggleCompareSelection(list, makeJob("2"));
    expect(list.map((j) => j.id)).toEqual(["1", "3"]);
  });
});
