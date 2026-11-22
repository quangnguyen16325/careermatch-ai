import { describe, expect, it } from "vitest";
import { filterCategories } from "./catalogUtils";
import type { CareerCategory } from "./types";

const categories: CareerCategory[] = [
  {
    id: "1",
    name: "Software Engineering",
    description: "Build software",
    _count: { jobs: 2 },
  },
  { id: "2", name: "Design", description: null, _count: { jobs: 0 } },
];

describe("filterCategories", () => {
  it("returns all categories for a blank search", () => {
    expect(filterCategories(categories, "  ")).toBe(categories);
  });

  it("searches category names and descriptions without case sensitivity", () => {
    expect(filterCategories(categories, "SOFTWARE")).toEqual([categories[0]]);
    expect(filterCategories(categories, "build")).toEqual([categories[0]]);
  });

  it("returns no matches when the search is unmatched", () => {
    expect(filterCategories(categories, "healthcare")).toEqual([]);
  });
});
