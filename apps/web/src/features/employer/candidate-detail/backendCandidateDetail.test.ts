import {beforeEach,describe,it,expect,vi} from "vitest";
import {BackendCandidateDetailDataSource,BackendCandidateWorkflowMutation,BackendShortlistMutation} from "./candidateDetailDataSource";
const request=vi.hoisted(()=>vi.fn());vi.mock("../recruitmentApi",async original=>({...await original<typeof import("../recruitmentApi")>(),recruitmentRequest:request}));
describe("backend candidate detail",()=>{
 beforeEach(()=>vi.clearAllMocks());
 it("maps history and profile without exposing a current unrelated CV",async()=>{
  request.mockResolvedValue({id:"app",jobId:"job",status:"REVIEWING",submittedAt:"2026-11-22T00:00:00Z",job:{title:"Engineer"},student:{fullName:"Candidate",user:{email:"candidate@example.com"},location:null,biography:null,headline:"Student",skills:[],cvs:[{storageKey:"private"}]},history:[{id:"event",toStatus:"REVIEWING",reason:"Human review",createdAt:"2026-11-22T00:00:00Z"}]});
  const result=await new BackendCandidateDetailDataSource().get("app");
  expect(result).toMatchObject({cv:null,source:"backend",applicationStatus:"REVIEWING",jobTitle:"Engineer",submittedAt:"2026-11-22T00:00:00Z",history:[{status:"REVIEWING",reason:"Human review"}]});
  expect(JSON.stringify(result)).not.toContain("storageKey");
 });
 it("maps an explicitly attached application CV and cover letter without exposing unrelated student CVs",async()=>{
  request.mockResolvedValue({id:"app-cv",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-29T00:00:00Z",coverLetter:"Excited to join.",cv:{id:"cv-1",originalName:"Le_Quang_Tho_CV.pdf",mimeType:"application/pdf",sizeBytes:24576,createdAt:"2026-11-28T00:00:00Z"},job:{title:"Backend Intern"},student:{fullName:"Le Quang Tho",user:{email:"tho@example.com"},location:null,biography:null,headline:"Backend Student",skills:[],cvs:[{storageKey:"private-unattached"}]},history:[]});
  const result=await new BackendCandidateDetailDataSource().get("app-cv");
  expect(result).toMatchObject({coverLetter:"Excited to join.",cv:{fileName:"Le_Quang_Tho_CV.pdf",contentType:"application/pdf",sizeBytes:24576,uploadedAt:"2026-11-28T00:00:00Z",downloadableApplicationId:"app-cv"}});
  expect(JSON.stringify(result)).not.toContain("storageKey");
  expect(JSON.stringify(result)).not.toContain("private-unattached");
 });
 it("maps the application-scoped match and supporting project evidence",async()=>{
  request.mockResolvedValue({id:"app-match",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-29T00:00:00Z",job:{title:"Backend Intern"},match:{id:"match",applicationId:"app-match",cvId:"cv-1",cvAnalysisId:"analysis-1",status:"COMPLETED",requirementsSource:"DESCRIPTION_INFERRED",score:90,skillScore:90,semanticScore:null,matchedSkills:["Python"],missingSkills:[],supportingEvidence:[{skill:"Python",source:"PROJECT",excerpt:"Built a Python API"}],explanation:"Rule-based estimate.",engineVersion:"rule-based-v2-description",errorCode:null,cvAnalysisProvider:"mock",cvAnalysisModel:"mock-keyword",createdAt:"2026-11-29T00:00:00Z",updatedAt:"2026-11-29T00:00:00Z"},student:{fullName:"Candidate",user:{email:"candidate@example.com"},location:null,biography:null,headline:null,skills:[]},history:[]});
  const result=await new BackendCandidateDetailDataSource().get("app-match");
  expect(result.match).toMatchObject({applicationId:"app-match",cvId:"cv-1",cvAnalysisId:"analysis-1",score:90,status:"COMPLETED",requirementsSource:"DESCRIPTION_INFERRED",cvAnalysisProvider:"mock",cvAnalysisModel:"mock-keyword",supportingEvidence:[{skill:"Python",source:"PROJECT"}]});
 });
 it("reports persistence only after the API confirms SHORTLISTED",async()=>{
  request.mockResolvedValue({status:"REJECTED"});expect((await new BackendShortlistMutation().setShortlisted("app",true)).ok).toBe(false);
  request.mockResolvedValue({status:"SHORTLISTED"});expect(await new BackendShortlistMutation().setShortlisted("app",true)).toEqual({ok:true,shortlisted:true,persisted:true});
  expect(await new BackendShortlistMutation().setShortlisted("app",false)).toMatchObject({ok:false});
 });

 it("posts supported review and rejection actions using their DTO fields",async()=>{
  request.mockResolvedValueOnce({status:"REVIEWING"}).mockResolvedValueOnce({status:"REJECTED"});
  const mutation=new BackendCandidateWorkflowMutation();
  await expect(mutation.perform("app-1","SUBMITTED","review"," Started review ")).resolves.toEqual({ok:true,status:"REVIEWING",persisted:true});
  await expect(mutation.perform("app-1","REVIEWING","reject"," Not a fit ")).resolves.toEqual({ok:true,status:"REJECTED",persisted:true});
  expect(request).toHaveBeenNthCalledWith(1,"/applications/app-1/review",{method:"POST",body:JSON.stringify({note:"Started review"})});
  expect(request).toHaveBeenNthCalledWith(2,"/applications/app-1/reject",{method:"POST",body:JSON.stringify({reason:"Not a fit"})});
 });

 it("blocks unsupported transitions and never reports API errors as success",async()=>{
  const mutation=new BackendCandidateWorkflowMutation();
  await expect(mutation.perform("app-1","ACCEPTED","review")).resolves.toMatchObject({ok:false});
  expect(request).not.toHaveBeenCalled();
  request.mockRejectedValueOnce(new Error("Forbidden"));
  await expect(mutation.perform("app-1","INTERVIEW","accept")).resolves.toMatchObject({ok:false,message:"Forbidden"});
 });
});
