
import {
  apiClient,
} from "../../../shared/api";
type StudentEducation = {
  institution: string;
  qualification: string;
  fieldOfStudy?: string | null;
  startDate: string;
  endDate?: string | null;
  description?: string | null;
};

type StudentExperience = {
  employer: string;
  title: string;
  startDate: string;
  endDate?: string | null;
  description?: string | null;
};

type StudentProject = {
  name: string;
  description: string;
  url?: string | null;
};

type StudentSkill = {
  skillId: string;
  name: string;
  level: number | null;
  source: string;
};

type StudentProfile = {
  id: string;
  fullName: string;
  headline: string | null;
  location: string | null;
  biography: string | null;
  careerGoal: string | null;
  graduationYear: number | null;
  education: StudentEducation[];
  experience: StudentExperience[];
  projects: StudentProject[];
  skills: StudentSkill[];
  version: number;
  createdAt: string;
  updatedAt: string;
};

type CreateStudentProfileRequest = {
  fullName: string;
  headline?: string | null;
  location?: string | null;
  biography?: string | null;
  careerGoal?: string | null;
  graduationYear?: number | null;
  education?: StudentEducation[];
  experience?: StudentExperience[];
  projects?: StudentProject[];
};

type UpdateStudentProfileRequest = Partial<
  Omit<CreateStudentProfileRequest, "fullName">
> & {
  fullName?: string;
  expectedVersion: number;
};

type ReplaceStudentSkillsRequest = {
  expectedVersion: number;
  skills: {
    skillId: string;
    level: number | null;
  }[];
};

type SkillCatalogItem = {
  id: string;
  name: string;
};

type CvMetadata = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};

type CvListResponse = {
  items: CvMetadata[];
  page: number;
  pageSize: number;
  total: number;
};

function getMyProfile() {
  return apiClient.get<StudentProfile>(
    "/students/me/profile",
  );
}

function createMyProfile(
  payload: CreateStudentProfileRequest,
) {
  return apiClient.post<StudentProfile>(
    "/students/me/profile",
    payload,
  );
}

function updateMyProfile(
  payload: UpdateStudentProfileRequest,
) {
  return apiClient.patch<StudentProfile>(
    "/students/me/profile",
    payload,
  );
}

function replaceMySkills(
  payload: ReplaceStudentSkillsRequest,
) {
  return apiClient.put<StudentProfile>(
    "/students/me/skills",
    payload,
  );
}

function searchSkills(
  search: string,
  limit = 20,
) {
  const query = new URLSearchParams({
    search,
    limit: String(limit),
  });

  return apiClient.get<SkillCatalogItem[]>(
    `/skills?${query.toString()}`,
  );
}

function getMyCvs(
  page = 1,
  pageSize = 20,
) {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });

  return apiClient.get<CvListResponse>(
    `/students/me/cvs?${query.toString()}`,
  );
}

function uploadMyCv(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  return apiClient.post<CvMetadata>(
    "/students/me/cvs",
    formData,
  );
}
function downloadMyCv(cvId: string) {
  return apiClient.getBlob(
    `/students/me/cvs/${encodeURIComponent(cvId)}/download`,
  );
}
function deleteMyCv(cvId: string) {
  return apiClient.delete<void>(
    `/students/me/cvs/${encodeURIComponent(cvId)}`,
  );
}

export {
  createMyProfile,
  deleteMyCv,
  downloadMyCv,
  getMyCvs,
  getMyProfile,
  replaceMySkills,
  searchSkills,
  updateMyProfile,
  uploadMyCv,
};

export type {
  CreateStudentProfileRequest,
  CvListResponse,
  CvMetadata,
  ReplaceStudentSkillsRequest,
  SkillCatalogItem,
  StudentEducation,
  StudentExperience,
  StudentProfile,
  StudentProject,
  StudentSkill,
  UpdateStudentProfileRequest,
};
