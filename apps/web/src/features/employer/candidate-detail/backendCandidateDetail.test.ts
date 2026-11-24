import {describe,it,expect,vi} from "vitest";
import {BackendCandidateDetailDataSource,BackendShortlistMutation} from "./candidateDetailDataSource";
const request=vi.hoisted(()=>vi.fn());vi.mock("../recruitmentApi",async original=>({...await original<typeof import("../recruitmentApi")>(),recruitmentRequest:request}));
describe("backend candidate detail",()=>{
 it("maps history and profile without exposing a current unrelated CV",async()=>{
  request.mockResolvedValue({id:"app",jobId:"job",status:"REVIEWING",submittedAt:"2026-11-22T00:00:00Z",job:{title:"Engineer"},student:{fullName:"Candidate",user:{email:"candidate@example.com"},location:null,biography:null,headline:"Student",skills:[],cvs:[{storageKey:"private"}]},history:[{id:"event",toStatus:"REVIEWING",reason:"Human review",createdAt:"2026-11-22T00:00:00Z"}]});
  const result=await new BackendCandidateDetailDataSource().get("app");
  expect(result).toMatchObject({cv:null,source:"backend",applicationStatus:"REVIEWING",jobTitle:"Engineer",submittedAt:"2026-11-22T00:00:00Z",history:[{status:"REVIEWING",reason:"Human review"}]});
  expect(JSON.stringify(result)).not.toContain("storageKey");
 });
 it("reports persistence only after the API confirms SHORTLISTED",async()=>{
  request.mockResolvedValue({status:"REJECTED"});expect((await new BackendShortlistMutation().setShortlisted("app",true)).ok).toBe(false);
  request.mockResolvedValue({status:"SHORTLISTED"});expect(await new BackendShortlistMutation().setShortlisted("app",true)).toEqual({ok:true,shortlisted:true,persisted:true});
  expect(await new BackendShortlistMutation().setShortlisted("app",false)).toMatchObject({ok:false});
 });
});
