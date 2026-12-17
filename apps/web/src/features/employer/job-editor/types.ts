/** Fields accepted by the employer job draft endpoints. Keep this aligned with
 * CreateJobDto, UpdateJobDto, and JobSkillInputDto in the API. */
export const JOB_WORK_MODES = ["ONSITE", "HYBRID", "REMOTE"] as const;

export type JobWorkMode = (typeof JOB_WORK_MODES)[number];

export type JobSkillInput = {
  skillId: string;
  required?: boolean;
  weight?: number;
};

export type JobDetailsInput = {
  employmentType?: "Full-time" | "Part-time" | "Contract" | "Internship" | null;
  salary?: string | null;
  experienceLevel?: string | null;
  requirements?: string | null;
  benefits?: string | null;
};

export type CreateJobDraftInput = JobDetailsInput & {
  title: string;
  description: string;
  location?: string;
  workMode?: JobWorkMode;
  categoryId?: string;
  skills?: JobSkillInput[];
};

export type UpdateJobInput = JobDetailsInput & {
  title?: string;
  description?: string;
  location?: string | null;
  workMode?: JobWorkMode | null;
  categoryId?: string | null;
  skills?: JobSkillInput[];
};

export type SkillCatalogItem = {
  id: string;
  name: string;
  normalizedName: string;
};

export type CareerCategoryOption = {
  id: string;
  name: string;
};

export type JobDraftFieldErrors = Partial<
  Record<
    "title" | "description" | "location" | "workMode" | "categoryId" | "skills",
    string
  >
>;

export type JobDraftSubmission =
  | { valid: true; payload: CreateJobDraftInput }
  | { valid: false; errors: JobDraftFieldErrors };
