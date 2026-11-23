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
  mocks.list.mockResolvedValue({data:[record,{...record,id:"scored",student:{...record.student,matches:[{score:91,matchedSkills:["Node.js"],missingSkills:["Redis"],explanation:"Skill evidence",engineVersion:"test",createdAt:"2026-11-22T00:00:00Z"}]}}],meta:{total:2,page:1,pageSize:8,totalPages:1}});
  const result=await new BackendApplicantDataSource().listForJob("job");
  expect(mocks.list).toHaveBeenCalledWith({jobId:"job",page:1},undefined);
  expect(result.pagination).toEqual({total:2,page:1,pageSize:8,totalPages:1});
  expect(result.applicants[0]).toMatchObject({matchScore:null,rankingEvidence:null});
  expect(result.applicants[1]).toMatchObject({matchScore:91,rankingEvidence:{matchedSkills:["Node.js"],missingSkills:["Redis"]}});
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
