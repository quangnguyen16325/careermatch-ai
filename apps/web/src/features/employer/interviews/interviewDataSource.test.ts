import { describe, expect, it } from "vitest";
import { developmentInterviewFixtures } from "./developmentInterviewFixtures";
import {
  DevelopmentInterviewDataSource,
  DevelopmentInterviewMutations,
  UnavailableInterviewDataSource,
  UnavailableInterviewInvitationMutation,
} from "./interviewDataSource";

describe("interview data contracts and development sources", () => {
  it("returns cloned, labeled fixtures through the development source", async () => {
    const source = new DevelopmentInterviewDataSource(
      developmentInterviewFixtures,
    );
    const rows = await source.list();
    expect(rows.map((row) => row.source)).toEqual([
      "development-fixture",
      "development-fixture",
      "development-fixture",
    ]);
    rows[0].candidateName = "Changed copy";
    expect((await source.list())[0].candidateName).toBe("Sample Candidate A");
  });

  it("does not silently supply fixtures from an unavailable data source", async () => {
    await expect(new UnavailableInterviewDataSource().list()).rejects.toThrow(
      "not connected",
    );
    await expect(
      new UnavailableInterviewInvitationMutation().create({
        applicationId: "app",
        scheduledAt: "2026-12-01T09:00:00.000Z",
        durationMin: 45,
        meetingUrl: null,
        location: null,
        notes: null,
      }),
    ).resolves.toMatchObject({ ok: false });
  });

  it("labels development mutations as non-persistent", async () => {
    const source = new DevelopmentInterviewDataSource([]);
    const result = await new DevelopmentInterviewMutations(source).create({
      applicationId: "dev-app",
      scheduledAt: "2026-12-01T09:00:00.000Z",
      durationMin: 45,
      meetingUrl: null,
      location: null,
      notes: null,
    });
    expect(result).toMatchObject({ ok: true, persisted: false });
    expect((await source.list())[0].status).toBe("PROPOSED");
  });
});
