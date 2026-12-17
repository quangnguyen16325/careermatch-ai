import { apiClient } from "../../shared/api/apiClient";

export type StartupStage = "IDEA" | "MVP" | "BETA" | "GROWTH";
export type StartupProjectStatus = "RECRUITING" | "IN_PROGRESS" | "CLOSED";
export type StartupRequestDirection = "APPLICATION" | "INVITATION";
export type StartupRequestStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";

export interface StartupRoleSkill {
  skillId: string;
  name: string;
  required: boolean;
}

export interface StartupRoleItem {
  id: string;
  title: string;
  description: string | null;
  slots: number;
  filledSlots?: number;
  skills: StartupRoleSkill[];
  viewerFitScore?: number;
  viewerMatchedSkills?: string[];
  viewerMissingSkills?: string[];
}

export interface ExploreStartupProject {
  id: string;
  title: string;
  tagline: string;
  description: string;
  domain: string;
  stage: StartupStage;
  status: StartupProjectStatus;
  commitmentHoursPerWeek: number | null;
  workMode: string | null;
  contactChannel: string | null;
  founder: {
    id: string;
    fullName: string;
    headline: string | null;
    location: string | null;
  };
  isFounder: boolean;
  isMember: boolean;
  memberCount: number;
  bestFitScore: number;
  roles: StartupRoleItem[];
  createdAt: string;
}

export interface FounderProjectRequest {
  id: string;
  roleId: string;
  roleTitle: string;
  direction: StartupRequestDirection;
  status: StartupRequestStatus;
  message: string | null;
  hasCv: boolean;
  matchScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  createdAt: string;
  student: {
    id: string;
    fullName: string;
    headline: string | null;
    location: string | null;
    contactEmail: string | null;
  };
}

export interface MyStartupProject {
  id: string;
  title: string;
  tagline: string;
  description: string;
  domain: string;
  stage: StartupStage;
  status: StartupProjectStatus;
  commitmentHoursPerWeek: number | null;
  workMode: string | null;
  contactChannel: string | null;
  createdAt: string;
  roles: StartupRoleItem[];
  requests: FounderProjectRequest[];
}

export interface AvailableTeammate {
  studentId: string;
  fullName: string;
  headline: string | null;
  location: string | null;
  careerGoal: string | null;
  skills: string[];
  desiredRoles: string[];
  commitmentHoursPerWeek: number | null;
  pitch: string | null;
  fitScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface StartupAvailability {
  isOpen: boolean;
  desiredRoles: string[];
  commitmentHoursPerWeek: number | null;
  pitch: string | null;
}

export interface MyStartupRequest {
  id: string;
  direction: StartupRequestDirection;
  status: StartupRequestStatus;
  message: string | null;
  hasCv: boolean;
  matchScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  role: { id: string; title: string };
  project: {
    id: string;
    title: string;
    tagline: string;
    stage: StartupStage;
    domain: string;
    founderName: string;
    contactChannel: string | null;
    founderEmail: string | null;
  };
  createdAt: string;
}

export interface StartupAiFitAdvice {
  summary: string;
  teamValueAdd: string[];
  risksAndGaps: string[];
  interviewQuestions: string[];
  provider: string;
  model: string;
  advisoryOnly: true;
}

export function exploreStartupProjects(params: {
  search?: string;
  stage?: string;
  page?: number;
}) {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.stage && params.stage !== "ALL") query.set("stage", params.stage);
  query.set("page", String(params.page ?? 1));
  query.set("pageSize", "12");
  return apiClient.get<{
    data: ExploreStartupProject[];
    meta: { total: number; page: number; pageSize: number; totalPages: number };
  }>(`/startups/projects?${query.toString()}`);
}

export function listMyStartupProjects() {
  return apiClient.get<{ data: MyStartupProject[] }>("/startups/projects/my");
}

export function createStartupProject(payload: {
  title: string;
  tagline: string;
  description: string;
  domain: string;
  stage: StartupStage;
  commitmentHoursPerWeek?: number;
  workMode?: string;
  contactChannel?: string;
  roles: {
    title: string;
    description?: string;
    slots?: number;
    skills?: { skillId: string; required?: boolean }[];
  }[];
}) {
  return apiClient.post("/startups/projects", payload);
}

export function updateStartupProjectStatus(
  projectId: string,
  status: StartupProjectStatus,
) {
  return apiClient.patch(`/startups/projects/${encodeURIComponent(projectId)}`, {
    status,
  });
}

export function updateStartupProject(
  projectId: string,
  payload: { title: string; tagline: string; description: string; stage: StartupStage; contactChannel: string },
) {
  return apiClient.patch(`/startups/projects/${encodeURIComponent(projectId)}`, payload);
}

export function getMyStartupAvailability() {
  return apiClient.get<StartupAvailability>("/startups/availability/me");
}

export function updateMyStartupAvailability(payload: {
  isOpen: boolean;
  desiredRoles?: string[];
  commitmentHoursPerWeek?: number;
  pitch?: string;
}) {
  return apiClient.put<StartupAvailability>("/startups/availability/me", payload);
}

export function listAvailableTeammates(params: {
  search?: string;
  roleId?: string;
}) {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.roleId) query.set("roleId", params.roleId);
  const qs = query.toString();
  return apiClient.get<{ data: AvailableTeammate[] }>(
    `/startups/teammates${qs ? `?${qs}` : ""}`,
  );
}

export function createStartupJoinRequest(
  projectId: string,
  payload: { roleId: string; message?: string; cvId?: string },
) {
  return apiClient.post(
    `/startups/projects/${encodeURIComponent(projectId)}/requests`,
    payload,
  );
}

export function createStartupInvitation(
  projectId: string,
  payload: { roleId: string; studentId: string; message?: string },
) {
  return apiClient.post(
    `/startups/projects/${encodeURIComponent(projectId)}/invitations`,
    payload,
  );
}

export function listMyStartupRequests() {
  return apiClient.get<{ data: MyStartupRequest[] }>("/startups/requests/me");
}

export function decideStartupRequest(
  requestId: string,
  decision: "ACCEPTED" | "REJECTED" | "WITHDRAWN",
) {
  return apiClient.post(
    `/startups/requests/${encodeURIComponent(requestId)}/decision`,
    { decision },
  );
}

export function requestStartupAiFit(
  requestId: string,
  consentToExternalProcessing: boolean,
  locale: "vi" | "en",
) {
  return apiClient.post<StartupAiFitAdvice>(
    `/startups/requests/${encodeURIComponent(requestId)}/ai-fit`,
    { consentToExternalProcessing, locale },
  );
}

export function listOwnedCvsForStartup() {
  return apiClient.get<{
    items: { id: string; originalName: string }[];
  }>("/students/me/cvs?page=1&pageSize=20");
}

export function downloadStartupRequestCv(requestId: string) {
  return apiClient.getBlob(`/startups/requests/${encodeURIComponent(requestId)}/cv/download`);
}
