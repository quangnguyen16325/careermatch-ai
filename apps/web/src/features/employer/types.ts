import type { CompanyApiProfile } from "./companyApi";

export type CompanyProfile = CompanyApiProfile;

export type JobStatus =
  | "Published"
  | "Draft"
  | "Closed"
  | "Pending approval"
  | "Rejected";
export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Internship";

export type JobPosting = {
  id: string;
  title: string;
  department?: string;
  location: string;
  experienceLevel?: string;
  employmentType?: EmploymentType;
  salary?: string;
  deadline?: string;
  status: JobStatus;
  description: string;
  requirements?: string;
  benefits?: string;
  categoryId?: string | null;
  workMode?: "ONSITE" | "HYBRID" | "REMOTE" | null;
  requiredSkills?: Array<{
    id: string;
    name: string;
    normalizedName: string;
    required: boolean;
    weight: number;
  }>;
};
