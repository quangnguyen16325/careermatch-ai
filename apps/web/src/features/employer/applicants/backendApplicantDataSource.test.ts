import {beforeEach,describe,it,expect,vi} from "vitest";
import {BackendApplicantDataSource} from "./applicantDataSource";
const mocks=vi.hoisted(()=>({list:vi.fn(),job:vi.fn()}));
vi.mock("../recruitmentApi",async original=>({...await original<typeof import("../recruitmentApi")>(),listRecruitmentApplicationsPage:mocks.list}));
vi.mock("../job-editor/jobApi",()=>({getEmployerJob:mocks.job}));
beforeEach(()=>vi.clearAllMocks());
describe("backend applicant ranking",()=>{
 it("uses only supplied match evidence and preserves unknown scores",async()=>{
  mocks.job.mockResolvedValue({id:"job",title:"Engineer"});
  const record={id:"application",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-22T00:00:00Z",student:{fullName:"Candidate",user:{email:"candidate@example.com"}}};
  mocks.list.mockResolvedValue({data:[record,{...record,id:"scored",match:{id:"match-1",status:"COMPLETED",requirementsSource:"STRUCTURED",score:91,skillScore:90,semanticScore:null,matchedSkills:["Node.js"],missingSkills:["Redis"],supportingEvidence:[{skill:"Node.js",source:"PROJECT",excerpt:"Built a Node.js service"}],explanation:"Skill evidence",engineVersion:"test",errorCode:null,cvAnalysisProvider:"mock",cvAnalysisModel:"mock-keyword",createdAt:"2026-11-22T00:00:00Z",updatedAt:"2026-11-22T00:00:00Z"}}],meta:{total:2,page:1,pageSize:8,totalPages:1}});
  const result=await new BackendApplicantDataSource().listForJob("job");
  expect(mocks.list).toHaveBeenCalledWith({jobId:"job",page:1},undefined);
  expect(result.pagination).toEqual({total:2,page:1,pageSize:8,totalPages:1});
  expect(result.applicants[0]).toMatchObject({matchScore:null,matchStatus:"PENDING",rankingEvidence:null});
  expect(result.applicants[1]).toMatchObject({matchScore:91,matchStatus:"COMPLETED",rankingEvidence:{matchedSkills:["Node.js"],missingSkills:["Redis"],supportingEvidence:[{skill:"Node.js",source:"PROJECT"}]}});
 });

 it("does not display stale legacy zero scores as completed application matches",async()=>{
  mocks.job.mockResolvedValue({id:"job",title:"Engineer"});
  const record={id:"application",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-22T00:00:00Z",match:{id:"match-1",applicationId:"application",cvId:"cv-1",cvAnalysisId:"analysis-1",status:"STALE",requirementsSource:null,score:null,skillScore:null,semanticScore:null,matchedSkills:[],missingSkills:[],supportingEvidence:[],explanation:null,engineVersion:"rule-based-v1",errorCode:null,cvAnalysisProvider:null,cvAnalysisModel:null,createdAt:"2026-11-22T00:00:00Z",updatedAt:"2026-11-22T00:00:00Z"},student:{fullName:"Candidate",user:{email:"candidate@example.com"}}};
  mocks.list.mockResolvedValue({data:[record],meta:{total:1,page:1,pageSize:8,totalPages:1}});
  const result=await new BackendApplicantDataSource().listForJob("job");
  expect(result.applicants[0]).toMatchObject({matchScore:null,matchStatus:"STALE"});
 });

 it("preserves CV source diagnostics without presenting a score",async()=>{
  mocks.job.mockResolvedValue({id:"job",title:"Engineer"});
  const record={id:"application",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-22T00:00:00Z",match:{id:"match-1",applicationId:"application",cvId:"cv-1",cvAnalysisId:"analysis-1",status:"FAILED",requirementsSource:"NONE",score:null,skillScore:null,semanticScore:null,matchedSkills:[],missingSkills:[],supportingEvidence:[],explanation:"The match service returned an invalid response.",engineVersion:"rule-based-v2",errorCode:"AI_INVALID_RESPONSE",cvAnalysisProvider:"mock",cvAnalysisModel:"mock-keyword",createdAt:"2026-11-22T00:00:00Z",updatedAt:"2026-11-22T00:00:00Z"},student:{fullName:"Candidate",user:{email:"candidate@example.com"}}};
  mocks.list.mockResolvedValue({data:[record],meta:{total:1,page:1,pageSize:8,totalPages:1}});
  const result=await new BackendApplicantDataSource().listForJob("job");
  expect(result.applicants[0]).toMatchObject({
   matchScore:null,
   matchStatus:"FAILED",
   rankingEvidence:{
    applicationId:"application",
    cvId:"cv-1",
    cvAnalysisId:"analysis-1",
    errorCode:"AI_INVALID_RESPONSE",
    cvAnalysisProvider:"mock",
    cvAnalysisModel:"mock-keyword",
   },
  });
 });

 it("makes abandoned processing matches retryable after their lease expires",async()=>{
  mocks.job.mockResolvedValue({id:"job",title:"Engineer"});
  const record={id:"application",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-22T00:00:00Z",match:{id:"match-1",applicationId:"application",cvId:"cv-1",cvAnalysisId:null,status:"PROCESSING",requirementsSource:null,score:null,skillScore:null,semanticScore:null,matchedSkills:[],missingSkills:[],supportingEvidence:[],explanation:null,engineVersion:"pending-v1",errorCode:null,cvAnalysisProvider:null,cvAnalysisModel:null,createdAt:"2020-01-01T00:00:00Z",updatedAt:"2020-01-01T00:00:00Z"},student:{fullName:"Candidate",user:{email:"candidate@example.com"}}};
  mocks.list.mockResolvedValue({data:[record],meta:{total:1,page:1,pageSize:8,totalPages:1}});
  const result=await new BackendApplicantDataSource().listForJob("job");
  expect(result.applicants[0]).toMatchObject({matchScore:null,matchStatus:"STALE"});
 });

 it("loads all pages using the same server search and status filters when requested",async()=>{
  mocks.job.mockResolvedValue({id:"job",title:"Engineer"});
  const data=[{id:"app-1",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-22T00:00:00Z",student:{fullName:"Candidate",user:{email:"candidate@example.com"}}}];
  mocks.list.mockResolvedValueOnce({data,meta:{total:51,page:1,pageSize:50,totalPages:2}}).mockResolvedValueOnce({data,meta:{total:51,page:2,pageSize:50,totalPages:2}});
  const result=await new BackendApplicantDataSource().listForJob("job",{search:" Ada ",status:"SUBMITTED",loadAllPages:true});
  expect(mocks.list).toHaveBeenNthCalledWith(1,{jobId:"job",search:" Ada ",status:"SUBMITTED",loadAllPages:true,page:1},undefined);
  expect(mocks.list).toHaveBeenNthCalledWith(2,{jobId:"job",search:" Ada ",status:"SUBMITTED",loadAllPages:true,page:2},undefined);
  expect(result.applicants).toHaveLength(2);
 });
});
