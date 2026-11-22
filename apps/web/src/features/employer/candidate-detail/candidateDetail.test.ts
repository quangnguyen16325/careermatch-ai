import { describe, expect, it } from "vitest";
import {
  DevelopmentCandidateDetailDataSource,
  UnavailableCandidateDetailDataSource,
  UnavailableShortlistMutation,
} from "./candidateDetailDataSource";
import { developmentCandidateFixtures } from "./developmentCandidateFixtures";

describe("candidate detail contracts and sources", () => {
  it("returns labeled synthetic fixture data only through the development source", async () => {
    const record = await new DevelopmentCandidateDetailDataSource(
      developmentCandidateFixtures,
    ).get("dev-application-detail-001");
    expect(record?.source).toBe("development-fixture");
    expect(record?.cv?.authorizedUrl).toBeNull();
    expect(record?.match?.score).toBe(0);
  });

  it("reports missing records and rejects a production API assumption", async () => {
    expect(
      await new DevelopmentCandidateDetailDataSource(
        developmentCandidateFixtures,
      ).get("missing"),
    ).toBeNull();
    await expect(
      new UnavailableCandidateDetailDataSource().get(
        "dev-application-detail-001",
      ),
    ).rejects.toThrow("not connected");
  });

  it("does not claim shortlist persistence without an API", async () => {
    await expect(
      new UnavailableShortlistMutation().setShortlisted("app-1", true),
    ).resolves.toMatchObject({ ok: false });
  });
});
