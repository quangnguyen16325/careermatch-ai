import { expect, test, type Page } from "@playwright/test";

// Requires the isolated Docker stack and minimal seed. Never enable on a shared database.
test.skip(process.env.E2E_STARTUP_LIVE !== "1", "Requires an explicitly enabled disposable Startup Hub database");

test("real startup join and invitation decisions persist", async ({ browser }) => {
  const founderContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const founder = await founderContext.newPage();
  const student = await studentContext.newPage();
  const created: string[] = [];
  async function call(page: Page, path: string, method = "GET", body?: object, expected = 200) {
    const response = await page.request.fetch(`/api/v1${path}`, {
      method,
      headers: { Origin: new URL(page.url()).origin, ...(page === founder && founderToken ? { Authorization: `Bearer ${founderToken}` } : {}), ...(page === student && studentToken ? { Authorization: `Bearer ${studentToken}` } : {}) },
      ...(body ? { data: body } : {}),
    });
    expect(response.status(), `${method} ${path}`).toBe(expected);
    return response.status() === 204 ? null : response.json();
  }
  let founderToken = "";
  let studentToken = "";
  try {
    await Promise.all([founder.goto("/"), student.goto("/")]);
    founderToken = (await call(founder, "/auth/login", "POST", { email: "student.baole@careermatch.local", password: "Password123!" })).accessToken;
    studentToken = (await call(student, "/auth/login", "POST", { email: "student.alex@careermatch.local", password: "Password123!" })).accessToken;
    await call(student, "/startups/availability/me", "PUT", { isOpen: true, desiredRoles: ["Developer"] });
    const makeProject = async (title: string) => {
      const project = await call(founder, "/startups/projects", "POST", { title, tagline: "A real integration test project", description: "A disposable project for startup integration checks.", domain: "Education", stage: "IDEA", roles: [{ title: "Developer", slots: 1 }] }, 201);
      created.push(project.id as string);
      return project;
    };
    const project = await makeProject(`Join test ${Date.now()}`);
    await student.goto("/student?section=startup-hub");
    const card = student.locator("article, section, div").filter({ has: student.getByRole("heading", { name: project.title, exact: true }) }).filter({ has: student.getByRole("button", { name: /^(Apply|Xin tham gia)$/ }) }).last();
    await card.getByRole("button", { name: /^(Apply|Xin tham gia)$/ }).click();
    await expect(student.getByRole("dialog")).toBeVisible();
    await student.getByRole("dialog").getByRole("button", { name: /Send Join Request|Gửi yêu cầu tham gia/ }).click();
    await expect(student.getByRole("dialog")).toBeHidden();
    const sent = await call(student, "/startups/requests/me");
    const first = sent.data.find((item: { project: { id: string } }) => item.project.id === project.id);
    expect(first).toMatchObject({ status: "PENDING", hasCv: false });
    await call(founder, `/startups/requests/${first.id}/decision`, "POST", { decision: "REJECTED" });
    const cvs = await call(student, "/students/me/cvs?page=1&pageSize=20");
    expect(cvs.items.length).toBeGreaterThan(0);
    const second = await call(student, `/startups/projects/${project.id}/requests`, "POST", { roleId: project.roles[0].id, cvId: cvs.items[0].id }, 201);
    await call(student, `/startups/projects/${project.id}/requests`, "POST", { roleId: project.roles[0].id }, 409);
    await call(founder, `/startups/requests/${second.id}/decision`, "POST", { decision: "ACCEPTED" });
    const invitationProject = await makeProject(`Invitation test ${Date.now()}`);
    const teammates = await call(founder, "/startups/teammates");
    const candidate = teammates.data.find((item: { fullName: string }) => item.fullName.includes("Alex"));
    expect(candidate).toBeTruthy();
    const inviteBody = { roleId: invitationProject.roles[0].id, studentId: candidate.studentId };
    const invitation = await call(founder, `/startups/projects/${invitationProject.id}/invitations`, "POST", inviteBody, 201);
    await call(founder, `/startups/projects/${invitationProject.id}/invitations`, "POST", inviteBody, 409);
    const inbox = await call(student, "/startups/requests/me");
    expect(inbox.data.some((item: { id: string; status: string }) => item.id === invitation.id && item.status === "PENDING")).toBe(true);
    await call(student, `/startups/requests/${invitation.id}/decision`, "POST", { decision: "REJECTED" });
    const another = await call(founder, `/startups/projects/${invitationProject.id}/invitations`, "POST", inviteBody, 201);
    await call(student, `/startups/requests/${another.id}/decision`, "POST", { decision: "ACCEPTED" });
  } finally {
    for (const id of created) await call(founder, `/startups/projects/${id}`, "PATCH", { status: "CLOSED" }).catch(() => {});
    await founderContext.close();
    await studentContext.close();
  }
});
