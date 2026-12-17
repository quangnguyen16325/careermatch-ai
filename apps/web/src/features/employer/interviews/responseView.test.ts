import { describe, expect, it } from "vitest";
import { getCandidateResponseView } from "./responseView";

describe("getCandidateResponseView", () => {
  it("distinguishes an invitation awaiting response from unavailable response data", () => {
    expect(
      getCandidateResponseView({
        status: "PENDING",
        respondedAt: null,
        declineReason: null,
      }),
    ).toMatchObject({
      state: "pending",
      label: "Awaiting candidate response",
    });
    expect(getCandidateResponseView(null)).toMatchObject({
      state: "unavailable",
      label: "Candidate response unavailable",
    });
  });

  it("renders an accepted response with its response time when available", () => {
    expect(
      getCandidateResponseView({
        status: "ACCEPTED",
        respondedAt: "2026-11-19T08:00:00.000Z",
        declineReason: null,
      }),
    ).toMatchObject({ state: "responded", label: "Accepted by candidate" });
  });

  it("renders a decline reason only when the response supplies one", () => {
    expect(
      getCandidateResponseView({
        status: "DECLINED",
        respondedAt: null,
        declineReason: "  Schedule conflict  ",
      }),
    ).toMatchObject({
      state: "responded",
      label: "Declined by candidate",
      declineReason: "Schedule conflict",
    });
  });
});
