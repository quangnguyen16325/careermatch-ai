import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

async function loginAsBao(page: Page) {
  await page.goto("/");
  const session = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "student.baole@careermatch.local", password: "Password123!" }),
    });
    if (!response.ok) throw new Error(`Seeded Student login failed (${response.status}).`);
    return response.json() as Promise<{ accessToken: string }>;
  });
  expect(session.accessToken).toBeTruthy();
}

test("Student manages private CV documents with upload feedback and delete confirmation", async ({ page }) => {
  await loginAsBao(page);
  await page.goto("/student?section=cvs");
  await expect(page.getByRole("heading", { name: "My CVs" })).toBeVisible();
  await expect(
    page.locator("#cv-file").or(page.locator(".cm-cv-document-item").first()),
  ).toBeAttached();
  if (!(await page.locator("#cv-file").count())) {
    await page.getByRole("button", { name: "Upload a CV", exact: true }).click();
  }
  await page.locator("#cv-file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a CV") });
  await page.getByRole("button", { name: "Upload CV", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Choose a PDF or DOCX file.");
  await expect(page.getByRole("button", { name: "Upload CV", exact: true })).toBeEnabled();

  const fileName = `cv-redesign-${randomUUID()}.pdf`;
  const bytes = await readFile("../api/test/fixtures/analysis-readable.pdf");
  await page.locator("#cv-file").setInputFiles({ name: fileName, mimeType: "application/pdf", buffer: bytes });
  await expect(page.getByText(fileName)).toBeVisible();
  await expect(page.getByText("Ready to upload")).toBeVisible();
  const uploaded = page.waitForResponse((response) => response.url().endsWith("/students/me/cvs") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Upload CV", exact: true }).click();
  const uploadResponse = await uploaded;
  expect(uploadResponse.ok()).toBe(true);
  const cvId = (await uploadResponse.json()).id as string;
  await expect(page.locator(".cm-cv-success-toast")).toContainText("CV uploaded.");
  await expect(page.getByRole("heading", { name: fileName })).toBeVisible();
  const newCv = page.locator(".cm-cv-document-item").filter({ hasText: fileName });

  await page.screenshot({ path: "test-results/student-cvs-desktop.png", fullPage: true });
  for (const width of [1440, 1280, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `No horizontal overflow at ${width}px`).toBe(true);
  }
  await page.screenshot({ path: "test-results/student-cvs-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });

  const download = page.waitForEvent("download");
  await newCv.getByRole("button", { name: "Download", exact: true }).click();
  expect((await download).suggestedFilename()).toBe(fileName);

  await newCv.getByRole("button", { name: `Delete ${fileName}`, exact: true }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByRole("heading", { name: "Delete this CV?" })).toBeVisible();
  await expect(dialog.getByText(fileName)).toBeVisible();
  await page.getByRole("button", { name: "Keep CV" }).click();
  await expect(page.getByRole("heading", { name: fileName })).toBeVisible();

  await newCv.getByRole("button", { name: `Delete ${fileName}`, exact: true }).click();
  const deleted = page.waitForResponse((response) => response.url().endsWith(`/students/me/cvs/${cvId}`) && response.request().method() === "DELETE");
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.locator(".cm-cv-success-toast")).toContainText("CV deleted.");
  await expect(page.getByRole("heading", { name: fileName })).toHaveCount(0);
  expect((await deleted).ok()).toBe(true);
});
