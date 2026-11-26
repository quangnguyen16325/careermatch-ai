import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "../../../shared/api";
import {
  acceptInterview,
  chronologicalStatusHistory,
  declineInterview,
  type StudentApplication,
} from "./studentApplicationApi";

vi.mock("../../../shared/api", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const interview = {
  id: "interview-1",
  applicationId: "application-1",
  scheduledAt: "2026-12-01T10:00:00.000Z",
  durationMin: 45,
  meetingUrl: "https://meet.example.com",
  location: null,
  status: "ACCEPTED",
  notes: null,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T11:00:00.000Z",
};

describe("student application tracking", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("sorts status history chronologically", () => {
    const application = {
      history: [
        {
          id: "later",
          fromStatus: "REVIEWING",
          toStatus: "SHORTLISTED",
          reason: null,
          changedById: "employer-1",
          createdAt: "2026-11-21T10:00:00.000Z",
        },
        {
          id: "earlier",
          fromStatus: null,
          toStatus: "SUBMITTED",
          reason: "Submitted",
          changedById: "student-1",
          createdAt: "2026-11-20T10:00:00.000Z",
        },
      ],
    } as StudentApplication;

    expect(chronologicalStatusHistory(application).map((entry) => entry.id)).toEqual([
      "earlier",
      "later",
    ]);
  });

  it("handles applications with no status history", () => {
    expect(chronologicalStatusHistory({} as StudentApplication)).toEqual([]);
  });

  it("accepts an interview through the authorized API", async () => {
    vi.mocked(apiClient.post).mockResolvedValue(interview);

    await expect(acceptInterview("interview-1")).resolves.toMatchObject({
      id: "interview-1",
      status: "ACCEPTED",
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/interviews/interview-1/accept",
      {},
    );
  });

  it("declines an interview with an optional reason", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      ...interview,
      status: "DECLINED",
    });

    await declineInterview("interview-1", "University exam conflict");

    expect(apiClient.post).toHaveBeenCalledWith(
      "/interviews/interview-1/decline",
      { reason: "University exam conflict" },
    );
  });
});
