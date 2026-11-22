import { getWorkspaceAccessToken } from "../auth/workspaceSession";
export class RecruitmentApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) { super(message); this.name="RecruitmentApiError"; this.status=status; }
}
export type MatchRecord = {score:number; matchedSkills:unknown; missingSkills:unknown; explanation:string; engineVersion:string; createdAt:string};
export type ApplicationRecord = {
 id:string;jobId:string;status:string;submittedAt:string;coverLetter:string|null;
 student:{id:string;fullName:string;headline:string|null;biography:string|null;location:string|null;user:{email:string};skills:{skill:{name:string}}[];matches?:MatchRecord[]};
 job:{id:string;title:string};
 history:{id:string;toStatus:string;fromStatus:string|null;note?:string|null;reason?:string|null;createdAt:string;changedById:string}[];
 interviews:InterviewRecord[];
};
export type InterviewRecord = {id:string;applicationId:string;scheduledAt:string;durationMin:number;meetingUrl:string|null;location:string|null;notes:string|null;status:"PROPOSED"|"ACCEPTED"|"DECLINED"|"COMPLETED"|"CANCELLED";respondedAt?:string|null;declineReason?:string|null;createdAt:string;updatedAt:string};
export async function recruitmentRequest<T>(path:string, init:RequestInit={}):Promise<T> {
 const token=await getWorkspaceAccessToken();
 let response:Response;
 try {response=await fetch(`${(import.meta.env.VITE_API_URL || "/api/v1").replace(/\/+$/,"")}${path}`,{...init,cache:"no-store",headers:{Authorization:`Bearer ${token}`,...(init.body?{"Content-Type":"application/json"}:{}),...init.headers}});}
 catch{throw new RecruitmentApiError(0,"Could not connect. The outcome of a submitted change is unknown; reload before retrying.");}
 const payload:unknown=await response.json().catch(()=>null);
 if(!response.ok){const code=payload && typeof payload==="object" && "code" in payload? String(payload.code):"";
 const message=response.status===401?"Sign in to continue.":response.status===403?"You do not have access to this record.":response.status===404?"This record was not found.":response.status===400||response.status===409?`This action could not be completed (${code || "invalid or stale state"}). Reload and review the current state.`:"The service is unavailable. Reload before retrying a change.";
 throw new RecruitmentApiError(response.status,message);}
 if(!payload || typeof payload!=="object")throw new RecruitmentApiError(502,"The service returned an invalid response. Reload to confirm any submitted change.");
 return payload as T;
}
export async function listRecruitmentApplications(jobId?:string):Promise<ApplicationRecord[]> {
 const all:ApplicationRecord[]=[];let pages=1;
 for(let page=1;page<=pages;page++){
  const params=new URLSearchParams({page:String(page),pageSize:"50"});if(jobId)params.set("jobId",jobId);
  const result=await recruitmentRequest<{data:ApplicationRecord[];meta:{totalPages:number}}>(`/applications?${params}`);
  if(!Array.isArray(result.data)||!Number.isInteger(result.meta?.totalPages)||result.meta.totalPages<0)throw new RecruitmentApiError(502,"Invalid application list.");
  all.push(...result.data);pages=result.meta.totalPages;
 }
 return all;
}
export function skillNames(value:unknown):string[]{return Array.isArray(value)?value.flatMap(x=>typeof x==="string"?[x]:x && typeof x==="object" && typeof x.name==="string"?[x.name]:[]):[];}
