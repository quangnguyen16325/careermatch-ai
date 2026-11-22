import {describe,it,expect,vi} from "vitest";
import {BackendApplicantDataSource} from "./applicantDataSource";
const mocks=vi.hoisted(()=>({list:vi.fn(),job:vi.fn()}));
vi.mock("../recruitmentApi",async original=>({...await original<typeof import("../recruitmentApi")>(),listRecruitmentApplications:mocks.list}));
vi.mock("../job-editor/jobApi",()=>({getEmployerJob:mocks.job}));
describe("backend applicant ranking",()=>{
 it("uses only supplied match evidence and preserves unknown scores",async()=>{
  mocks.job.mockResolvedValue({id:"job",title:"Engineer"});
  const record={id:"application",jobId:"job",status:"SUBMITTED",submittedAt:"2026-11-22T00:00:00Z",student:{fullName:"Candidate",user:{email:"candidate@example.com"}}};
  mocks.list.mockResolvedValue([record,{...record,id:"scored",student:{...record.student,matches:[{score:91,matchedSkills:["Node.js"],missingSkills:["Redis"],explanation:"Skill evidence",engineVersion:"test",createdAt:"2026-11-22T00:00:00Z"}]}}]);
  const result=await new BackendApplicantDataSource().listForJob("job");
  expect(mocks.list).toHaveBeenCalledWith("job");
  expect(result.applicants[0]).toMatchObject({matchScore:null,rankingEvidence:null});
  expect(result.applicants[1]).toMatchObject({matchScore:91,rankingEvidence:{matchedSkills:["Node.js"],missingSkills:["Redis"]}});
 });
});
