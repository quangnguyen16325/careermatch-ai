import { describe, expect, it } from "vitest";
import {
  createEmptyStudentProfileForm,
  toStudentProfilePayload,
  validateStudentProfileForm,
} from "./profileForm";

describe("Student profile form", () => {
  it("normalizes and submits all supported profile sections together", () => {
    const form = {
      ...createEmptyStudentProfileForm(),
      fullName: "  Alex Student  ",
      careerGoal: "  Backend engineer  ",
      graduationYear: "2027",
      education: [
        {
          institution: "  Example University ",
          qualification: " Bachelor ",
          fieldOfStudy: " Computer Science ",
          startDate: "2023-09-01",
          endDate: "",
          description: "  ",
        },
      ],
      experience: [
        {
          employer: " Example Labs ",
          title: " Developer ",
          startDate: "2025-01-01",
          endDate: null,
          description: " Built APIs ",
        },
      ],
      projects: [
        {
          name: " Career Match ",
          description: " Student project ",
          url: " https://example.com ",
        },
      ],
    };

    expect(validateStudentProfileForm(form)).toBeNull();
    expect(toStudentProfilePayload(form)).toEqual({
      fullName: "Alex Student",
      headline: null,
      location: null,
      biography: null,
      careerGoal: "Backend engineer",
      graduationYear: 2027,
      education: [
        {
          institution: "Example University",
          qualification: "Bachelor",
          fieldOfStudy: "Computer Science",
          startDate: "2023-09-01",
          endDate: null,
          description: null,
        },
      ],
      experience: [
        {
          employer: "Example Labs",
          title: "Developer",
          startDate: "2025-01-01",
          endDate: null,
          description: "Built APIs",
        },
      ],
      projects: [
        {
          name: "Career Match",
          description: "Student project",
          url: "https://example.com",
        },
      ],
    });
  });

  it("rejects incomplete records and invalid date ranges before submission", () => {
    const form = {
      ...createEmptyStudentProfileForm(),
      fullName: "Alex",
      education: [
        {
          institution: "Example University",
          qualification: "Bachelor",
          startDate: "2024-09-01",
          endDate: "2024-08-31",
        },
      ],
    };

    expect(validateStudentProfileForm(form)).toBe(
      "An end date cannot be earlier than its start date.",
    );
    expect(
      validateStudentProfileForm({
        ...form,
        education: [{ ...form.education[0], institution: " " }],
      }),
    ).toBe("Complete the required fields in each profile section.");
  });

  it("validates the graduation year and required profile name", () => {
    const form = {
      ...createEmptyStudentProfileForm(),
      fullName: " ",
      graduationYear: "2101",
    };

    expect(validateStudentProfileForm(form)).toBe("Enter your full name.");
    expect(
      validateStudentProfileForm({ ...form, fullName: "Alex" }),
    ).toBe("Enter a graduation year between 1900 and 2100.");
  });
});
