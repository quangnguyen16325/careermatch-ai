import type {
  CreateStudentProfileRequest,
  StudentEducation,
  StudentExperience,
  StudentProfile,
  StudentProject,
} from "../api";

export type StudentProfileForm = {
  fullName: string;
  headline: string;
  location: string;
  biography: string;
  careerGoal: string;
  graduationYear: string;
  education: StudentEducation[];
  experience: StudentExperience[];
  projects: StudentProject[];
};

function createEmptyStudentProfileForm(): StudentProfileForm {
  return {
    fullName: "",
    headline: "",
    location: "",
    biography: "",
    careerGoal: "",
    graduationYear: "",
    education: [],
    experience: [],
    projects: [],
  };
}

function toStudentProfileForm(profile: StudentProfile): StudentProfileForm {
  return {
    fullName: profile.fullName,
    headline: profile.headline ?? "",
    location: profile.location ?? "",
    biography: profile.biography ?? "",
    careerGoal: profile.careerGoal ?? "",
    graduationYear: profile.graduationYear?.toString() ?? "",
    education: profile.education.map((entry) => ({ ...entry })),
    experience: profile.experience.map((entry) => ({ ...entry })),
    projects: profile.projects.map((entry) => ({ ...entry })),
  };
}

function validateStudentProfileForm(form: StudentProfileForm): string | null {
  if (!form.fullName.trim()) return "Enter your full name.";

  if (
    form.education.some(
      (entry) =>
        !entry.institution.trim() ||
        !entry.qualification.trim() ||
        !entry.startDate,
    ) ||
    form.experience.some(
      (entry) => !entry.employer.trim() || !entry.title.trim() || !entry.startDate,
    ) ||
    form.projects.some(
      (entry) => !entry.name.trim() || !entry.description.trim(),
    )
  ) {
    return "Complete the required fields in each profile section.";
  }

  if (
    form.education.some(
      (entry) => entry.endDate && entry.endDate < entry.startDate,
    ) ||
    form.experience.some(
      (entry) => entry.endDate && entry.endDate < entry.startDate,
    )
  ) {
    return "An end date cannot be earlier than its start date.";
  }

  const graduationYear = form.graduationYear.trim()
    ? Number(form.graduationYear)
    : null;
  if (
    graduationYear !== null &&
    (!Number.isInteger(graduationYear) ||
      graduationYear < 1900 ||
      graduationYear > 2100)
  ) {
    return "Enter a graduation year between 1900 and 2100.";
  }

  return null;
}

function toStudentProfilePayload(
  form: StudentProfileForm,
): CreateStudentProfileRequest {
  const optionalText = (value: string | null | undefined) =>
    value?.trim() || null;

  return {
    fullName: form.fullName.trim(),
    headline: optionalText(form.headline),
    location: optionalText(form.location),
    biography: optionalText(form.biography),
    careerGoal: optionalText(form.careerGoal),
    graduationYear: form.graduationYear.trim()
      ? Number(form.graduationYear)
      : null,
    education: form.education.map((entry) => ({
      institution: entry.institution.trim(),
      qualification: entry.qualification.trim(),
      fieldOfStudy: optionalText(entry.fieldOfStudy),
      startDate: entry.startDate,
      endDate: optionalText(entry.endDate),
      description: optionalText(entry.description),
    })),
    experience: form.experience.map((entry) => ({
      employer: entry.employer.trim(),
      title: entry.title.trim(),
      startDate: entry.startDate,
      endDate: optionalText(entry.endDate),
      description: optionalText(entry.description),
    })),
    projects: form.projects.map((entry) => ({
      name: entry.name.trim(),
      description: entry.description.trim(),
      url: optionalText(entry.url),
    })),
  };
}

export {
  createEmptyStudentProfileForm,
  toStudentProfileForm,
  toStudentProfilePayload,
  validateStudentProfileForm,
};
