import { describe, expect, it } from "vitest";
import {
  employerNavigation,
  getEmployerActiveNavigationItem,
} from "./employerNavigation";

describe("Employer candidate navigation", () => {
  it("provides one canonical, API-backed candidate entry", () => {
    const candidateEntries = employerNavigation.filter(
      (item) => item.id === "applicants",
    );

    expect(candidateEntries).toHaveLength(1);
    expect(candidateEntries[0]).toMatchObject({
      label: "Candidates",
      href: "/applicants",
    });
  });

  it("keeps the legacy candidates URL associated with the canonical navigation", () => {
    expect(getEmployerActiveNavigationItem("/candidates")?.href).toBe(
      "/applicants",
    );
    expect(getEmployerActiveNavigationItem("/candidates.html")?.href).toBe(
      "/applicants",
    );
    expect(getEmployerActiveNavigationItem("/applicants")?.href).toBe(
      "/applicants",
    );
    expect(getEmployerActiveNavigationItem("/applicants.html")?.href).toBe(
      "/applicants",
    );
  });
});
