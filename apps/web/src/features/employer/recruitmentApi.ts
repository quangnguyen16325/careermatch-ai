import { getWorkspaceAccessToken } from "../auth/workspaceSession";
import { serializeApplicantApiQuery, type ApplicantApiQuery } from "./applicants/applicantQuery";
export class RecruitmentApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "RecruitmentApiError";
    this.status = status;
    this.code = code;
  }
}
export type ApplicationCvRecord = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};
export type MatchStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "SOURCE_UNAVAILABLE"
  | "INSUFFICIENT_EVIDENCE"
  | "UNAVAILABLE"
  | "FAILED"
  | "STALE";
export type MatchRequirementsSource = "STRUCTURED" | "DESCRIPTION_INFERRED" | "NONE";
export type MatchRecord = {
  id: string;
  applicationId: string | null;
  cvId: string | null;
  cvAnalysisId: string | null;
  status: MatchStatus;
  requirementsSource: MatchRequirementsSource | null;
  score: number | null;
  skillScore: number | null;
  semanticScore: number | null;
  matchedSkills: unknown;
  missingSkills: unknown;
  supportingEvidence: unknown;
  explanation: string | null;
  engineVersion: string;
  errorCode: string | null;
  cvAnalysisProvider: string | null;
  cvAnalysisModel: string | null;
  createdAt: string;
  updatedAt: string;
};
export function effectiveMatchStatus(
  match: Pick<MatchRecord, "status" | "updatedAt">,
): MatchStatus {
  if (match.status !== "PROCESSING") return match.status;
  const updatedAt = Date.parse(match.updatedAt);
  return Number.isFinite(updatedAt) && Date.now() - updatedAt <= 120_000
    ? "PROCESSING"
    : "STALE";
}
export type ApplicationRecord = {
 id:string;jobId:string;status:string;submittedAt:string;coverLetter:string|null;
 match?:MatchRecord|null;
 cv?:ApplicationCvRecord|null;
 student:{id:string;fullName:string;headline:string|null;biography:string|null;location:string|null;user:{email:string};skills:{skill:{name:string}}[];matches?:MatchRecord[]};
 job:{id:string;title:string};
 history:{id:string;toStatus:string;fromStatus:string|null;note?:string|null;reason?:string|null;createdAt:string;changedById:string}[];
 interviews:InterviewRecord[];
};
export type InterviewRecord = {id:string;applicationId:string;scheduledAt:string;durationMin:number;meetingUrl:string|null;location:string|null;notes:string|null;status:"PROPOSED"|"ACCEPTED"|"DECLINED"|"COMPLETED"|"CANCELLED";respondedAt?:string|null;declineReason?:string|null;createdAt:string;updatedAt:string};
export type RecruitmentApplicationsPage = {
 data: ApplicationRecord[];
 meta: { total: number; page: number; pageSize: number; totalPages: number };
};
export async function recruitmentRequest<T>(path:string, init:RequestInit={}):Promise<T> {
 const token=await getWorkspaceAccessToken();
 let response:Response;
 try {response=await fetch(`${(import.meta.env.VITE_API_URL || "/api/v1").replace(/\/+$/,"")}${path}`,{...init,cache:"no-store",headers:{Authorization:`Bearer ${token}`,...(init.body?{"Content-Type":"application/json"}:{}),...init.headers}});}
 catch(error){if(error instanceof DOMException&&error.name==="AbortError")throw error;throw new RecruitmentApiError(0,"Could not connect. The outcome of a submitted change is unknown; reload before retrying.","NETWORK_ERROR");}
 const payload:unknown=await response.json().catch(()=>null);
 if(!response.ok){const code=payload && typeof payload==="object" && "code" in payload? String(payload.code):"";
 const message=response.status===401?"Sign in to continue.":response.status===403?"You do not have access to this record.":response.status===404?"This record was not found.":response.status===400||response.status===409?`This action could not be completed (${code || "invalid or stale state"}). Reload and review the current state.`:"The service is unavailable. Reload before retrying a change.";
 throw new RecruitmentApiError(response.status,message,code || undefined);}
 if(!payload || typeof payload!=="object")throw new RecruitmentApiError(502,"The service returned an invalid response. Reload to confirm any submitted change.");
 return payload as T;
}
export async function downloadApplicationCv(applicationId: string): Promise<Blob> {
  const token = await getWorkspaceAccessToken();
  let response: Response;
  try {
    response = await fetch(
      `${(import.meta.env.VITE_API_URL || "/api/v1").replace(/\/+$/, "")}/applications/${encodeURIComponent(applicationId)}/cv/download`,
      {
        method: "GET",
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new RecruitmentApiError(
      0,
      "Could not connect to download the CV. Try again.",
      "NETWORK_ERROR",
    );
  }
  if (!response.ok) {
    throw new RecruitmentApiError(
      response.status,
      response.status === 404
        ? "Attached CV is no longer available."
        : response.status === 403
          ? "You do not have permission to download this CV."
          : "Could not download the attached CV.",
    );
  }
  return response.blob();
}
export async function listRecruitmentApplicationsPage(
 input: ApplicantApiQuery,
 signal?: AbortSignal,
): Promise<RecruitmentApplicationsPage> {
 const params=serializeApplicantApiQuery(input);
 const result=await recruitmentRequest<unknown>(`/applications?${params}`,{method:"GET",signal});
 if(!isApplicationsPage(result))throw new RecruitmentApiError(502,"The service returned invalid application data.");
 return result;
}
export async function recalculateApplicationMatch(applicationId: string): Promise<MatchRecord | null> {
 return recruitmentRequest<MatchRecord | null>(`/applications/${encodeURIComponent(applicationId)}/match/recalculate`,{method:"POST"});
}

/** Loads every matching page for legacy consumers and global client-side score filters. */
export async function listRecruitmentApplications(jobId?:string):Promise<ApplicationRecord[]> {
 const all:ApplicationRecord[]=[];let page=1;let totalPages=1;
 while(page<=totalPages){
  const result=await listRecruitmentApplicationsPage({jobId:jobId ?? "",page,pageSize:50});
  all.push(...result.data);totalPages=result.meta.totalPages;page+=1;
 }
 return all;
}

function isRecord(value:unknown):value is Record<string,unknown>{return typeof value==="object"&&value!==null&&!Array.isArray(value);}
function isApplicationsPage(value:unknown):value is RecruitmentApplicationsPage{
 if(!isRecord(value)||!Array.isArray(value.data)||!isRecord(value.meta))return false;
 const {total,page,pageSize,totalPages}=value.meta;
 return Number.isInteger(total)&&Number(total)>=0&&Number.isInteger(page)&&Number(page)>=1&&Number.isInteger(pageSize)&&Number(pageSize)>=1&&Number.isInteger(totalPages)&&Number(totalPages)>=0&&value.data.every(isApplicationRecord);
}
function isApplicationRecord(value:unknown):value is ApplicationRecord{
 if(!isRecord(value)||!isRecord(value.student)||!isRecord(value.student.user)||!isRecord(value.job))return false;
 return typeof value.id==="string"&&typeof value.jobId==="string"&&typeof value.status==="string"&&typeof value.submittedAt==="string"&&typeof value.student.fullName==="string"&&typeof value.student.user.email==="string"&&typeof value.job.id==="string"&&typeof value.job.title==="string";
}
export function skillNames(value:unknown):string[]{return Array.isArray(value)?value.flatMap(x=>typeof x==="string"?[x]:x && typeof x==="object" && typeof x.name==="string"?[x.name]:[]):[];}
