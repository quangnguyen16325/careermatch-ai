import { describe, expect, it } from "vitest";
import {
  getCandidateActionNoteLimit,
  getCandidateWorkflowActions,
  isCandidateWorkflowAction,
} from "./candidateWorkflowActions";

describe("Employer candidate workflow actions", () => {
  it("accepts only action names backed by the candidate workflow API", () => {
    expect(isCandidateWorkflowAction("review")).toBe(true);
    expect(isCandidateWorkflowAction("shortlist")).toBe(true);
    expect(isCandidateWorkflowAction("schedule-interview")).toBe(false);
    expect(isCandidateWorkflowAction("move-status")).toBe(false);
    expect(isCandidateWorkflowAction(null)).toBe(false);
  });

  it.each([
    ["SUBMITTED", ["review", "shortlist", "reject"]],
    ["REVIEWING", ["shortlist", "reject"]],
    ["SHORTLISTED", ["reject"]],
    ["INTERVIEW", ["accept", "reject"]],
    ["ACCEPTED", []],
    ["REJECTED", []],
    ["WITHDRAWN", []],
    ["UNKNOWN", []],
  ])("returns only supported actions for %s", (status, actions) => {
    expect(getCandidateWorkflowActions(status)).toEqual(actions);
  });

  it("matches note limits from the backend DTOs", () => {
    expect(getCandidateActionNoteLimit("reject")).toBe(2000);
    expect(getCandidateActionNoteLimit("review")).toBe(1000);
    expect(getCandidateActionNoteLimit("shortlist")).toBe(1000);
    expect(getCandidateActionNoteLimit("accept")).toBe(1000);
  });
});
