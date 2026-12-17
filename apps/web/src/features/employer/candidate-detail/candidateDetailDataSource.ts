import {
  effectiveMatchStatus,
  recruitmentRequest,
  skillNames,
  type ApplicationRecord,
} from "../recruitmentApi";
import type {
  CandidateDetailDataSource,
  CandidateDetailRecord,
  CandidateWorkflowAction,
  CandidateWorkflowActionResult,
  CandidateWorkflowMutation,
  ShortlistMutation,
  ShortlistMutationResult,
} from "./types";
import { getCandidateWorkflowActions } from "./candidateWorkflowActions";

export class DevelopmentCandidateDetailDataSource implements CandidateDetailDataSource {
  private readonly records: CandidateDetailRecord[];

  constructor(records: CandidateDetailRecord[]) {
    this.records = records;
  }

  async get(applicationId: string) {
    return (
      this.records.find((record) => record.applicationId === applicationId) ??
      null
    );
  }
}

export class UnavailableCandidateDetailDataSource implements CandidateDetailDataSource {
  async get(_applicationId: string): Promise<CandidateDetailRecord | null> {
    throw new Error("Candidate detail API is not connected.");
  }
}

export class UnavailableShortlistMutation implements ShortlistMutation {
  async setShortlisted(
    _applicationId: string,
    _shortlisted: boolean,
  ): Promise<ShortlistMutationResult> {
    return {
      ok: false,
      message: "Shortlist changes are not connected to a backend API.",
    };
  }
}

export class BackendCandidateDetailDataSource implements CandidateDetailDataSource {
  async get(applicationId: string): Promise<CandidateDetailRecord> {
    if (!applicationId) throw new Error("Select an application from the applicant list first.");
    const record=await recruitmentRequest<ApplicationRecord>(`/applications/${encodeURIComponent(applicationId)}`);
    const match=record.match ?? null;
    const matchStatus=match ? effectiveMatchStatus(match) : null;
    const supportingEvidence = Array.isArray(match?.supportingEvidence)
      ? match.supportingEvidence.flatMap((item) =>
          item &&
          typeof item === "object" &&
          !Array.isArray(item) &&
          "skill" in item &&
          "source" in item &&
          "excerpt" in item &&
          typeof item.skill === "string" &&
          typeof item.source === "string" &&
          typeof item.excerpt === "string"
            ? [{ skill: item.skill, source: item.source, excerpt: item.excerpt }]
            : [],
        )
      : [];
    const attachedCv = record.cv && typeof record.cv.originalName === "string"
      ? {
          fileName: record.cv.originalName,
          contentType: record.cv.mimeType ?? null,
          sizeBytes: typeof record.cv.sizeBytes === "number" ? record.cv.sizeBytes : null,
          uploadedAt: record.cv.createdAt ?? null,
          authorizedUrl: null,
          downloadableApplicationId: record.id,
        }
      : null;
    return {applicationId:record.id,jobId:record.jobId,jobTitle:record.job.title,submittedAt:record.submittedAt,applicationStatus:record.status,coverLetter:record.coverLetter ?? null,
      profile:{displayName:record.student.fullName,email:record.student.user.email,location:record.student.location,summary:record.student.biography || record.student.headline,skills:record.student.skills.map(item=>item.skill.name),education:[],experience:[]},
      cv:attachedCv,
      match:match?{status:matchStatus ?? match.status,applicationId:match.applicationId,cvId:match.cvId,cvAnalysisId:match.cvAnalysisId,requirementsSource:match.requirementsSource,errorCode:match.errorCode,score:matchStatus==="COMPLETED"?match.score:null,matchedSkills:skillNames(match.matchedSkills),missingSkills:skillNames(match.missingSkills),supportingEvidence,explanation:match.explanation,engineVersion:match.engineVersion,cvAnalysisProvider:match.cvAnalysisProvider,cvAnalysisModel:match.cvAnalysisModel,calculatedAt:match.updatedAt ?? match.createdAt}:null,
      shortlist:{shortlisted:["SHORTLISTED","INTERVIEW","ACCEPTED"].includes(record.status)},
      history:record.history.map(item=>({id:item.id,status:item.toStatus,changedAt:item.createdAt,actorLabel:null,reason:item.reason || null})),source:"backend"};
  }
}
export class BackendShortlistMutation implements ShortlistMutation {
  async setShortlisted(applicationId:string,shortlisted:boolean):Promise<ShortlistMutationResult> {
    if(!shortlisted)return {ok:false,message:"Removing from the shortlist is not supported by the recruitment workflow."};
    try{
      const record=await recruitmentRequest<{status:string}>(`/applications/${encodeURIComponent(applicationId)}/shortlist`,{method:"POST",body:JSON.stringify({note:"Candidate shortlisted after human review."})});
      if(record.status!=="SHORTLISTED")return {ok:false,message:"The service did not confirm shortlisting. Reload before retrying."};
      return {ok:true,shortlisted:true,persisted:true};
    }catch(error){return {ok:false,message:error instanceof Error?error.message:"Shortlisting failed. Reload before retrying."};}
  }
}

const actionConfiguration: Record<CandidateWorkflowAction, { expectedStatus: string; path: string; field?: "note" | "reason"; maxLength: number }> = {
  review: { expectedStatus: "REVIEWING", path: "review", field: "note", maxLength: 1000 },
  shortlist: { expectedStatus: "SHORTLISTED", path: "shortlist", field: "note", maxLength: 1000 },
  accept: { expectedStatus: "ACCEPTED", path: "accept", field: "note", maxLength: 1000 },
  reject: { expectedStatus: "REJECTED", path: "reject", field: "reason", maxLength: 2000 },
};

export class BackendCandidateWorkflowMutation implements CandidateWorkflowMutation {
  async perform(
    applicationId: string,
    currentStatus: string,
    action: CandidateWorkflowAction,
    note = "",
  ): Promise<CandidateWorkflowActionResult> {
    const id = applicationId.trim();
    if (!id) return { ok: false, message: "Select an application before updating its status." };
    if (!getCandidateWorkflowActions(currentStatus).includes(action)) {
      return { ok: false, message: "This action is not available for the current application status. Reload and review the application." };
    }
    const configuration = actionConfiguration[action];
    const normalizedNote = note.trim();
    if (normalizedNote.length > configuration.maxLength) {
      return { ok: false, message: `The note must be ${configuration.maxLength} characters or fewer.` };
    }

    try {
      const payload = configuration.field && normalizedNote
        ? { [configuration.field]: normalizedNote }
        : {};
      const result = await recruitmentRequest<{ status: string }>(
        `/applications/${encodeURIComponent(id)}/${configuration.path}`,
        { method: "POST", body: JSON.stringify(payload) },
      );
      if (result.status !== configuration.expectedStatus) {
        return { ok: false, message: "The service did not confirm this status change. Reload the application before retrying." };
      }
      return { ok: true, status: result.status, persisted: true };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "The application status could not be updated. Reload before retrying.",
      };
    }
  }
}
