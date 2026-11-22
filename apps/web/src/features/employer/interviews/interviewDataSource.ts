import { listRecruitmentApplications, recruitmentRequest, type ApplicationRecord, type InterviewRecord } from "../recruitmentApi";
import type {
  CreateInterviewInvitationInput,
  HiringOutcomeMutation,
  HumanHiringOutcome,
  InterviewDataSource,
  InterviewInvitation,
  InterviewInvitationMutation,
  PreviewMutationResult,
} from "./types";

export class DevelopmentInterviewDataSource implements InterviewDataSource {
  private readonly records: InterviewInvitation[];

  constructor(records: InterviewInvitation[]) {
    this.records = records.map((record) => structuredClone(record));
  }

  async list(): Promise<InterviewInvitation[]> {
    return this.records.map((record) => structuredClone(record));
  }

  async create(
    input: CreateInterviewInvitationInput,
  ): Promise<InterviewInvitation> {
    const application = this.records.find(
      (record) => record.applicationId === input.applicationId,
    );
    const invitation: InterviewInvitation = {
      ...input,
      id: `dev-interview-created-${this.records.length + 1}`,
      candidateName:
        application?.candidateName ?? "Selected development candidate",
      jobTitle: application?.jobTitle ?? "Selected development job",
      status: "PROPOSED",
      response: { status: "PENDING", respondedAt: null, declineReason: null },
      outcome: null,
      source: "development-preview",
    };
    this.records.unshift(invitation);
    return structuredClone(invitation);
  }

  async recordOutcome(
    interviewId: string,
    outcome: HumanHiringOutcome,
  ): Promise<boolean> {
    const invitation = this.records.find((record) => record.id === interviewId);
    if (!invitation) return false;
    invitation.outcome = structuredClone(outcome);
    invitation.source = "development-preview";
    return true;
  }
}

export class UnavailableInterviewDataSource implements InterviewDataSource {
  async list(): Promise<InterviewInvitation[]> {
    throw new Error("Interview scheduling API is not connected.");
  }
}

export class UnavailableInterviewInvitationMutation implements InterviewInvitationMutation {
  async create(
    _input: CreateInterviewInvitationInput,
  ): Promise<PreviewMutationResult<InterviewInvitation>> {
    return { ok: false, message: "Interview invitation API is unavailable." };
  }
}

export class UnavailableHiringOutcomeMutation implements HiringOutcomeMutation {
  async record(
    _interviewId: string,
    _outcome: HumanHiringOutcome,
  ): Promise<PreviewMutationResult<HumanHiringOutcome>> {
    return { ok: false, message: "Hiring outcome API is unavailable." };
  }
}

export class DevelopmentInterviewMutations
  implements InterviewInvitationMutation, HiringOutcomeMutation
{
  private readonly source: DevelopmentInterviewDataSource;

  constructor(source: DevelopmentInterviewDataSource) {
    this.source = source;
  }

  async create(
    input: CreateInterviewInvitationInput,
  ): Promise<PreviewMutationResult<InterviewInvitation>> {
    if (!input.applicationId.trim()) {
      return { ok: false, message: "Select an application for this preview." };
    }
    const value = await this.source.create(input);
    return { ok: true, value, persisted: false };
  }

  async record(
    interviewId: string,
    outcome: HumanHiringOutcome,
  ): Promise<PreviewMutationResult<HumanHiringOutcome>> {
    const recorded = await this.source.recordOutcome(interviewId, outcome);
    return recorded
      ? { ok: true, value: structuredClone(outcome), persisted: false }
      : {
          ok: false,
          message: "This preview interview is no longer available.",
        };
  }
}

export function mapBackendInterview(record:InterviewRecord,application:ApplicationRecord):InterviewInvitation {
 const terminal = ["ACCEPTED","REJECTED"].includes(application.status);
 const decision=application.history.find(item=>item.toStatus===application.status);
 return {id:record.id,applicationId:record.applicationId,applicationStatus:application.status,candidateName:application.student.fullName,jobTitle:application.job.title,scheduledAt:record.scheduledAt,durationMin:record.durationMin,meetingUrl:record.meetingUrl,location:record.location,notes:record.notes,status:record.status,
 response:record.status==="ACCEPTED"||record.status==="DECLINED"?{status:record.status,respondedAt:null,declineReason:record.status==="DECLINED"?record.notes?.split("[Declined by candidate]: ").at(-1) || null:null}:record.status==="PROPOSED"?{status:"PENDING",respondedAt:null,declineReason:null}:null,
 outcome:terminal?{label:application.status,notes:decision?.reason || "",recordedAt:decision?.createdAt || null,recordedBy:decision?.changedById || null}:null,source:"backend"};
}
export class BackendInterviewWorkspace implements InterviewDataSource, InterviewInvitationMutation, HiringOutcomeMutation {
 applications:ApplicationRecord[]=[];
 async list():Promise<InterviewInvitation[]> {
   this.applications=await listRecruitmentApplications();
   return this.applications.flatMap(application=>application.interviews.map(record=>mapBackendInterview(record,application))).sort((a,b)=>b.scheduledAt.localeCompare(a.scheduledAt));
 }
 async create(input:CreateInterviewInvitationInput):Promise<PreviewMutationResult<InterviewInvitation>> {
   try{
     const {applicationId,...payload}=input;
     const record=await recruitmentRequest<InterviewRecord>(`/applications/${encodeURIComponent(applicationId)}/interviews`,{method:"POST",body:JSON.stringify(payload)});
     const application=await recruitmentRequest<ApplicationRecord>(`/applications/${encodeURIComponent(applicationId)}`);
     return {ok:true,value:mapBackendInterview(record,application),persisted:true};
   }catch(error){return {ok:false,message:error instanceof Error?error.message:"Could not confirm invitation. Reload before retrying."};}
 }
 async record(interviewId:string,outcome:HumanHiringOutcome):Promise<PreviewMutationResult<HumanHiringOutcome>> {
   if(!["ACCEPTED","REJECTED"].includes(outcome.label))return {ok:false,message:"Choose ACCEPTED or REJECTED."};
   try{
     const application=this.applications.find(app=>app.interviews.some(item=>item.id===interviewId));
     if(!application)return {ok:false,message:"This interview is no longer available. Reload the list."};
     const saved=await recruitmentRequest<ApplicationRecord>(`/applications/${encodeURIComponent(application.id)}/outcome`,{method:"POST",body:JSON.stringify({outcome:outcome.label,note:outcome.notes})});
     if(saved.status!==outcome.label)return {ok:false,message:"The service did not confirm this decision. Reload before retrying."};
     const decision=saved.history.find(item=>item.toStatus===saved.status);
     return {ok:true,value:{label:saved.status,notes:decision?.reason||outcome.notes,recordedAt:decision?.createdAt || null,recordedBy:decision?.changedById || null},persisted:true};
   }catch(error){return {ok:false,message:error instanceof Error?error.message:"Could not confirm outcome. Reload before retrying."};}
 }
}
