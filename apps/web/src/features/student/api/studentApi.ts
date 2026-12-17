import { ApiError, apiClient, getApiUrl, normalizeApiFailure } from "../../../shared/api";
import { clearWorkspaceSession, getWorkspaceAccessToken } from "../../auth/workspaceSession";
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
  avatarUrl?: string | null;
  coverUrl?: string | null;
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

type CvLatestAnalysis = {
  id: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  provider: string;
  model: string;
  skillCount: number;
  catalogSkillCount: number;
  errorCode: string | null;
  completedAt: string | null;
};

type CvMetadata = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  latestAnalysis?: CvLatestAnalysis | null;
};

type CvListResponse = {
  items: CvMetadata[];
  page: number;
  pageSize: number;
  total: number;
};

function getMyProfile() {
  return apiClient.get<StudentProfile>("/students/me/profile");
}

function createMyProfile(payload: CreateStudentProfileRequest) {
  return apiClient.post<StudentProfile>("/students/me/profile", payload);
}

function updateMyProfile(payload: UpdateStudentProfileRequest) {
  return apiClient.patch<StudentProfile>("/students/me/profile", payload);
}

function replaceMySkills(payload: ReplaceStudentSkillsRequest) {
  return apiClient.put<StudentProfile>("/students/me/skills", payload);
}

function searchSkills(search: string, limit = 20) {
  const query = new URLSearchParams({
    search,
    limit: String(limit),
  });

  return apiClient.get<SkillCatalogItem[]>(`/skills?${query.toString()}`);
}

function getMyCvs(page = 1, pageSize = 20) {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });

  return apiClient.get<CvListResponse>(`/students/me/cvs?${query.toString()}`);
}

function uploadMyCv(file: File, onProgress?: (progress: CvUploadProgress) => void) {
  const formData = new FormData();
  formData.append("file", file);
  return uploadWithProgress(formData, onProgress);
}

type CvUploadProgress = { loaded: number; total: number; percentage: number | null };

function uploadWithProgress(body: FormData, onProgress?: (progress: CvUploadProgress) => void): Promise<CvMetadata> {
  return getWorkspaceAccessToken().then((accessToken) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", getApiUrl("/students/me/cvs"));
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.upload.addEventListener("progress", (event) => {
      onProgress?.({
        loaded: event.loaded,
        total: event.total,
        percentage: event.lengthComputable && event.total > 0
          ? Math.min(100, Math.round((event.loaded / event.total) * 100))
          : null,
      });
    });
    xhr.addEventListener("load", () => {
      const contentType = xhr.getResponseHeader("content-type") ?? "";
      let payload: unknown = null;
      if (contentType.includes("application/json")) {
        try { payload = JSON.parse(xhr.responseText); } catch { payload = null; }
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        if (xhr.status === 401) {
          clearWorkspaceSession();
          window.dispatchEvent(new CustomEvent("workspace:session-expired"));
        }
        const failure = normalizeApiFailure(xhr.status, payload);
        const requestId = xhr.getResponseHeader("X-Request-Id");
        reject(new ApiError({ ...failure, ...(requestId ? { requestId } : {}) }));
        return;
      }
      resolve(payload as CvMetadata);
    });
    xhr.addEventListener("error", () => reject(new ApiError(normalizeApiFailure(0, {
      code: "NETWORK_ERROR",
      message: "Unable to connect to the server.",
    }))));
    xhr.addEventListener("abort", () => reject(new DOMException("Upload canceled.", "AbortError")));
    try { xhr.send(body); } catch {
      reject(new ApiError(normalizeApiFailure(0, {
        code: "NETWORK_ERROR",
        message: "Unable to connect to the server.",
      })));
    }
  }));
}

export type { CvUploadProgress };
function downloadMyCv(cvId: string) {
  return apiClient.getBlob(
    `/students/me/cvs/${encodeURIComponent(cvId)}/download`,
  );
}
function deleteMyCv(cvId: string) {
  return apiClient.delete<void>(`/students/me/cvs/${encodeURIComponent(cvId)}`);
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
  CvLatestAnalysis,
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
