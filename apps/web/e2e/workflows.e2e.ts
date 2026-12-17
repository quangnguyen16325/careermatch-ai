import {test,expect,type Page} from "@playwright/test";
const accounts={employer:"recruiter.techcorp@careermatch.local",student:"student.alex@careermatch.local",admin:"admin@careermatch.local"};
async function login(page:Page,role:keyof typeof accounts,email=accounts[role]){
 await page.goto("/");
 const result=await page.evaluate(async(email)=>{
  const response=await fetch("/api/v1/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password:"Password123!"})});
  if(!response.ok)throw new Error(`Login failed: ${response.status}`);return response.json() as Promise<{accessToken:string}>;
 },email);return result.accessToken;
}
async function api(page:Page,token:string,path:string,method="GET",body?:object){
 return page.evaluate(async({token,path,method,body})=>{
  const response=await fetch(`/api/v1${path}`,{method,headers:{Authorization:`Bearer ${token}`,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
  return {status:response.status,body:await response.json().catch(()=>null)};
 },{token,path,method,body});
}
async function adminSection(page:Page,name:string){await page.goto("/admin");await page.getByRole("group",{name:"Admin sections"}).getByRole("button",{name,exact:true}).click();}
async function noOverflow(page:Page) {
 const diagnostics = await page.evaluate(() => {
  const viewportWidth = window.innerWidth;
  const documentWidth = document.documentElement.scrollWidth;
  const bodyWidth = document.body.scrollWidth;
  const elementsOutsideViewport = Array.from(document.body.querySelectorAll("*"))
   .map((element) => {
    const rect = element.getBoundingClientRect();
    return {
     tagName: element.tagName.toLowerCase(),
     className: element.getAttribute("class") ?? "",
     rect: {
      x: rect.x,
      y: rect.y,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
     },
    };
   })
   .filter(({ rect }) => rect.width > 0 && (rect.left < 0 || rect.right > viewportWidth))
   .slice(0, 15);

  return {
   viewportWidth,
   documentWidth,
   bodyWidth,
   elementsOutsideViewport,
   hasOverflow: documentWidth > viewportWidth || bodyWidth > viewportWidth,
  };
 });

 if (diagnostics.hasOverflow) {
  console.error("Horizontal overflow diagnostics:", JSON.stringify(diagnostics, null, 2));
 }

 expect(diagnostics.documentWidth <= diagnostics.viewportWidth).toBe(true);
}

test("workspace guards reject anonymous and wrong-role users",async({page})=>{
 await page.goto("/admin");
 await expect(page).toHaveURL(/\/sign-in\?workspace=admin$/);
 await expect(page.getByRole("heading",{name:"Sign in to your account",exact:true})).toBeVisible();
 await login(page,"employer");await page.goto("/admin");await expect(page.getByRole("heading",{name:"Access not permitted"})).toBeVisible();
});

test("company verification persists and survives concurrent StrictMode reads",async({page})=>{
 const failures:number[]=[];page.on("response",r=>{if(r.url().endsWith("/auth/refresh")&&r.status()!==200)failures.push(r.status());});
 await login(page,"admin");await adminSection(page,"Company verification");
 // Re-selecting an already loaded filter must not leave the queue loading forever.
 await expect(page.getByText(/\d+ compan(?:y|ies) found/)).toBeVisible();
 await page.getByLabel("Filter company verification status").selectOption("PENDING");
 const approve=page.getByRole("button",{name:"Approve",exact:true});
 await expect(page.getByText(/\d+ compan(?:y|ies) found/)).toBeVisible();
 if(await approve.count()){
  await page.getByRole("button",{name:"View details",exact:true}).first().click();
  const details=page.getByRole("dialog");
  await expect(details.getByText("Company verification details",{exact:true})).toBeVisible();
  await expect(details.getByText("Employer accounts",{exact:true})).toBeVisible();
  await details.getByRole("button",{name:/Close details for/}).click();
  await page.getByRole("button",{name:"Reject",exact:true}).first().click();
  const rejectDialog=page.getByRole("alertdialog");
  await rejectDialog.getByRole("button",{name:"Confirm Reject",exact:true}).click();
  await expect(rejectDialog.getByRole("alert")).toHaveText("Enter a reason before rejecting.");
  await rejectDialog.getByRole("textbox",{name:/Reason/}).fill("short");
  await rejectDialog.getByRole("button",{name:"Confirm Reject",exact:true}).click();
  await expect(rejectDialog.getByRole("alert")).toContainText("at least 10 characters");
  await rejectDialog.getByRole("textbox",{name:/Reason/}).fill("Documents need review");
  await rejectDialog.getByRole("button",{name:"Cancel",exact:true}).click();
  await approve.first().click();await page.getByRole("alertdialog").getByRole("button",{name:"Confirm Approve",exact:true}).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
 }
 await adminSection(page,"Company verification");await page.getByLabel("Filter company verification status").selectOption("VERIFIED");
 await expect(page.getByText("InnovateAI Labs",{exact:true})).toBeVisible();expect(failures).toEqual([]);
});

test("catalog CRUD handles duplicate names and protects linked skills",async({page})=>{
 await login(page,"admin");await adminSection(page,"Skills");const name=`E2E skill ${Date.now()}`;
 await page.getByRole("button",{name:"Add skill",exact:true}).click();await page.getByLabel("Skill name",{exact:true}).fill("React");
 await page.getByRole("button",{name:"Create skill",exact:true}).click();await expect(page.getByText("A skill with this name already exists.",{exact:true})).toBeVisible();
 await page.getByLabel("Skill name",{exact:true}).fill(name);await page.getByRole("button",{name:"Create skill",exact:true}).click();
 await page.getByRole("button",{name:`Edit ${name}`,exact:true}).click();await page.getByLabel("Skill name",{exact:true}).fill(name+" renamed");await page.getByRole("button",{name:"Save skill",exact:true}).click();
 await expect(page.getByText(`Skill “${name} renamed” updated.`,{exact:true})).toBeVisible();
 await adminSection(page,"Skills");await page.getByRole("button",{name:`Delete ${name} renamed`,exact:true}).click();await page.getByRole("button",{name:"Confirm delete",exact:true}).click();
 await expect(page.getByText(`Skill “${name} renamed” deleted.`,{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Delete React",exact:true}).click();await page.getByRole("button",{name:"Confirm delete",exact:true}).click();await expect(page.getByRole("alertdialog").getByText(/linked to a job/)).toBeVisible();
 await page.getByRole("alertdialog").getByRole("button",{name:"Cancel",exact:true}).click();await page.setViewportSize({width:390,height:844});await noOverflow(page);
});

test("persisted jobs, moderation, apply, shortlist, interview response and human outcome",async({page})=>{
 await login(page,"employer");await page.goto("/employer");const title=`E2E engineer ${Date.now()}`;
 await page.getByRole("button",{name:"Create job",exact:true}).click();await page.getByRole("textbox",{name:/^Job title/}).fill(title);
 await page.getByLabel("Job description").fill("A synthetic test job for an authorized end to end hiring workflow.");
 await page.getByLabel("Career category").selectOption({label:"Software Development"});await page.getByLabel("Work mode").selectOption("HYBRID");
 await page.getByLabel("Search skill catalog").fill("React");await page.getByRole("button",{name:"Add React",exact:true}).click();
 const createdPromise=page.waitForResponse(r=>r.url().endsWith("/jobs")&&r.request().method()==="POST");
 await page.getByRole("button",{name:"Save draft",exact:true}).click();const created=await createdPromise;expect(created.status()).toBe(201);const job=await created.json() as {id:string};
 await page.reload();await page.getByRole("button",{name:`Edit ${title}`,exact:true}).click();await page.getByRole("textbox",{name:/^Job title/}).fill(title+" updated");await page.getByRole("button",{name:"Save draft",exact:true}).click();
 await page.getByRole("button",{name:`Submit ${title} updated for approval`,exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Confirm",exact:true}).click();
 await page.getByRole("button",{name:`Withdraw ${title} updated to draft`,exact:true}).waitFor();
 await login(page,"admin");await adminSection(page,"Job moderation");
 await page.getByRole("row").filter({hasText:title+" updated"}).getByRole("button").click();await page.getByRole("button",{name:"Approve and publish",exact:true}).click();
 await page.getByRole("alertdialog").getByRole("button",{name:"Approve and publish",exact:true}).click();await expect(page.getByText("Job approved successfully.",{exact:true})).toBeVisible();
 // A lost response must not become a false confirmed success or an automatic retry.
 await page.getByRole("button",{name:"Close job details",exact:true}).click();await page.locator("select").selectOption("PUBLISHED");
 await page.getByRole("row").filter({hasText:title+" updated"}).getByRole("button").click();
 let attempts=0;await page.route("**/admin/jobs/*/moderate",route=>{attempts++;return route.abort();});
 await page.getByRole("button",{name:"Close listing",exact:true}).click();await page.getByRole("alertdialog").getByRole("button",{name:"Close listing",exact:true}).click();
 await expect(page.getByText(/The decision outcome could not be confirmed/)).toBeVisible();expect(attempts).toBe(1);await expect(page.getByText(/The API confirmed this decision/)).toHaveCount(0);await page.unroute("**/admin/jobs/*/moderate");
 const studentToken=await login(page,"student");const application=await api(page,studentToken,"/applications","POST",{jobId:job.id,coverLetter:"Synthetic application created by the disposable browser regression."});expect(application.status).toBe(201);const appId=application.body.id as string;
 const otherStudentToken=await login(page,"student","student.baole@careermatch.local");expect((await api(page,otherStudentToken,`/applications/${appId}`)).status).toBe(403);
 const employerToken=await login(page,"employer");await page.goto(`/candidates?jobId=${job.id}`);await expect(page.getByRole("heading",{name:"Applicants and ranking",exact:true})).toBeVisible();await expect(page.getByRole("heading",{name:"Alex Nguyen",exact:true})).toBeVisible();await expect(page.getByLabel(/Provided match score \d+(?:\.\d+)? percent|Match score unavailable/)).toBeVisible();
 await page.getByRole("link",{name:"View candidate",exact:true}).click();await page.getByRole("button",{name:"Start review",exact:true}).click();await page.getByRole("button",{name:"Confirm action",exact:true}).click();await expect(page.getByText("Application updated to REVIEWING.",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Add to shortlist",exact:true}).click();await page.getByRole("button",{name:"Confirm",exact:true}).click();await expect(page.getByRole("dialog").locator("dl").getByText("SHORTLISTED",{exact:true})).toBeVisible();
 await page.reload();await expect(page.getByRole("dialog").locator("dl").getByText("SHORTLISTED",{exact:true})).toBeVisible();
 const applicationDetails=await api(page,studentToken,`/applications/${appId}`);expect(applicationDetails.status).toBe(200);expect(applicationDetails.body.history.map((entry:{toStatus:string})=>entry.toStatus)).toEqual(["SUBMITTED","REVIEWING","SHORTLISTED"]);
 await page.getByRole("button",{name:"Close candidate details",exact:true}).click();await page.getByRole("link",{name:"Open interview workspace",exact:true}).click();await expect(page).toHaveURL(new RegExp(`/interviews\\?applicationId=${appId}`));await expect(page.getByRole("combobox").first()).toHaveValue(appId);
 const date=new Date(Date.now()+2*86400000);const local=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 await page.getByLabel("Date and time (local)",{exact:true}).fill(local);await page.getByLabel("Duration (minutes)",{exact:true}).fill("45");await page.getByLabel("Location (optional)",{exact:true}).fill("Synthetic test meeting room");
 const studentContext=await page.context().browser()!.newContext({baseURL:page.url()});const studentPage=await studentContext.newPage();const studentInboxToken=await login(studentPage,"student");const unreadBefore=(await api(studentPage,studentInboxToken,"/notifications/unread-count")).body.unreadCount as number;
 await studentPage.goto("/student?section=notifications");await expect(studentPage.getByRole("heading",{name:"Notifications",exact:true})).toBeVisible();await expect(studentPage.getByText("Live updates connected",{exact:true})).toBeVisible({timeout:15000});
 const invitationPromise=page.waitForResponse(r=>r.url().endsWith(`/applications/${appId}/interviews`)&&r.request().method()==="POST");await page.getByRole("button",{name:"Send invitation",exact:true}).click();const invitation=await invitationPromise;expect(invitation.status()).toBe(201);
 const notificationCard=studentPage.getByRole("article").filter({hasText:title+" updated"}).filter({hasText:/Interview invitation/i});await expect(notificationCard).toHaveCount(1);
 await expect(studentPage.getByRole("button",{name:`Notifications, ${unreadBefore+1} unread`,exact:true})).toBeVisible({timeout:15000});
 const notificationList=await api(studentPage,studentInboxToken,"/notifications?page=1&limit=20");const invitationNotification=notificationList.body.items.find((item:{data?:{applicationId?:string}})=>item.data?.applicationId===appId) as {id:string};
 expect((await api(studentPage,employerToken,`/notifications/${invitationNotification.id}/read`,"PATCH",{})).status).toBe(404);
 await studentPage.setViewportSize({width:390,height:844});await notificationCard.getByRole("button",{name:"Mark as read",exact:true}).click();await expect(notificationCard.getByText("Read",{exact:true})).toBeVisible();
 await expect(studentPage.getByRole("button",{name:unreadBefore>0?`Notifications, ${unreadBefore} unread`:"Notifications",exact:true})).toBeVisible({timeout:15000});
 await studentContext.close();
 await login(page,"student");await page.goto("/student?section=applications");
 const tracked = page.getByRole("article").filter({has:page.getByRole("heading",{name:title+" updated",exact:true})});
 const historyButton = tracked.getByRole("button",{name:/Status history/});
 if(await historyButton.getAttribute("aria-expanded") !== "true") await historyButton.click();
 const timeline=tracked.getByRole("list",{name:"Application status timeline"});
 for(const state of ["Submitted","In review","Shortlisted"]) await expect(timeline.getByText(state,{exact:true})).toBeVisible();
 await tracked.getByRole("button",{name:"Accept invitation",exact:true}).click();
 await expect(page.getByText("Interview invitation accepted.",{exact:true}).first()).toBeVisible();
 const declinedInvitation=await api(page,employerToken,`/applications/${appId}/interviews`,"POST",{scheduledAt:new Date(Date.now()+3*86400000).toISOString(),durationMin:30,location:"Synthetic follow-up interview room"});expect(declinedInvitation.status).toBe(201);const declinedInterviewId=declinedInvitation.body.id as string;
 expect((await api(page,otherStudentToken,`/interviews/${declinedInterviewId}/decline`,"POST",{reason:"Not my invitation"})).status).toBe(403);
 await page.reload();
 await tracked.getByRole("button",{name:"Decline",exact:true}).click();
 const declineDialog=page.getByRole("alertdialog");
 await declineDialog.getByLabel("Reason (optional)").fill("Schedule conflict");
 await declineDialog.getByRole("button",{name:"Confirm decline"}).click();
 await expect(tracked.getByText("Interview invitation declined.",{exact:true}).first()).toBeVisible();
 expect((await api(page,studentToken,`/interviews/${declinedInterviewId}/decline`,"POST",{reason:"Duplicate response"})).status).toBe(400);

 await login(page,"employer");await page.goto("/interviews");
 const interviewRows=page.locator('section[aria-labelledby="interview-list-heading"] > div').filter({hasText:title+" updated"});const acceptedRow=interviewRows.filter({hasText:"Accepted by candidate"});await expect(acceptedRow.getByText("Accepted by candidate",{exact:true})).toBeVisible();
 await acceptedRow.getByRole("button",{name:"Record hiring outcome",exact:true}).click();await acceptedRow.getByLabel("Outcome (entered by Employer)").selectOption("ACCEPTED");await acceptedRow.getByLabel("Notes (optional)",{exact:true}).fill("Human decision entered after reviewing the candidate and interview evidence.");await acceptedRow.getByRole("button",{name:"Review hiring decision",exact:true}).click();await page.getByRole("dialog",{name:"Confirm hiring outcome"}).getByRole("button",{name:"Confirm",exact:true}).click();
 await expect(interviewRows.getByText(/Outcome:\s*ACCEPTED/).first()).toBeVisible();await page.reload();await expect(interviewRows.getByText(/Outcome:\s*ACCEPTED/).first()).toBeVisible();await expect(interviewRows.getByRole("button",{name:"Record hiring outcome",exact:true})).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});await noOverflow(page);
});

test("backend match evidence is advisory and filters have real empty states",async({page})=>{
 await login(page,"employer");await page.goto("/applicants");await page.getByLabel("Select job").selectOption({label:"Backend Developer Intern"});
 await expect(page.getByRole("heading",{name:"Alex Nguyen",exact:true})).toBeVisible();await expect(page.getByLabel("Provided match score 91 percent",{exact:true})).toBeVisible();
 const statusRequest=page.waitForRequest(request=>{const url=new URL(request.url());return url.pathname.endsWith("/applications")&&url.searchParams.get("status")==="SUBMITTED";});
 await page.getByLabel("Filter by application status").selectOption("SUBMITTED");
 expect(new URL((await statusRequest).url()).searchParams.get("pageSize")).toBe("8");
 const searchRequest=page.waitForRequest(request=>{const url=new URL(request.url());return url.pathname.endsWith("/applications")&&url.searchParams.get("search")==="missing-candidate";});
 await page.getByRole("searchbox").fill("missing-candidate");await searchRequest;
 await expect(page.getByRole("heading",{name:"No applicants match these filters"})).toBeVisible();
 await page.getByRole("button",{name:"Clear filters",exact:true}).click();await page.setViewportSize({width:390,height:844});await noOverflow(page);
});
