import { describe, expect, it } from "vitest";
import { validateInterviewInvitation } from "./validation";
import type { CreateInterviewInvitationInput } from "./types";

const validInput: CreateInterviewInvitationInput = {
  applicationId: "dev-application-001",
  scheduledAt: new Date(Date.now()+7200000).toISOString(),
  durationMin: 45,
  meetingUrl: null,
  location: null,
  notes: null,
};

describe("validateInterviewInvitation", () => {
  it("accepts a valid application and schema-shaped invitation", () => {
    expect(
      validateInterviewInvitation(validInput, [validInput.applicationId]),
    ).toEqual({});
  });

  it("requires an available application, valid datetime, and positive integer duration", () => {
    expect(
      validateInterviewInvitation(
        {
          ...validInput,
          applicationId: "unknown",
          scheduledAt: "bad",
          durationMin: 0.5,
        },
        ["available"],
      ),
    ).toMatchObject({
      applicationId: expect.any(String),
      scheduledAt: expect.any(String),
      durationMin: expect.any(String),
    });
  });

  it("rejects past/near schedules and durations outside the backend range",()=>{
    for(const durationMin of [1,14,181])expect(validateInterviewInvitation({...validInput,durationMin},[validInput.applicationId])).toHaveProperty("durationMin");
    expect(validateInterviewInvitation({...validInput,scheduledAt:new Date().toISOString()},[validInput.applicationId])).toHaveProperty("scheduledAt");
  });
  it("accepts optional location and URL absence, but rejects unsafe or malformed links", () => {
    expect(
      validateInterviewInvitation(
        { ...validInput, meetingUrl: "javascript:alert(1)" },
        [validInput.applicationId],
      ),
    ).toHaveProperty("meetingUrl");
    expect(
      validateInterviewInvitation({ ...validInput, meetingUrl: "not a URL" }, [
        validInput.applicationId,
      ]),
    ).toHaveProperty("meetingUrl");
  });
});
