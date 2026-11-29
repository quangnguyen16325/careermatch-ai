import { test, expect } from "@playwright/test";

// Generate a unique email suffix without importing node:crypto.
function createUniqueId(): string {
  return `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
}

// Read environment variables without requiring @types/node.
type RuntimeGlobal = typeof globalThis & {
  process?: {
    env?: Record<string, string | undefined>;
  };
};

const env =
  (globalThis as RuntimeGlobal).process?.env ?? {};

async function expectStudentWorkspaceRequiresSignIn(
  page: import("@playwright/test").Page,
) {
  try {
    await page.goto("/student");
  } catch (error) {
    // The protected route replaces the document with sign-in. Chromium may
    // report that expected client redirect as an interrupted goto.
    expect(String(error)).toContain("interrupted by another navigation");
  }

  await expect(page).toHaveURL(/\/sign-in\?workspace=student$/i);
}

test(
  "dedicated Student form rejects nonexistent credentials and links to recovery",
  async ({ page }) => {
    await page.goto("/sign-in?workspace=student");

    await page.getByRole("link", {
      name: "Open Student sign-in",
    }).click();
    await page.evaluate(() => localStorage.setItem("cm-locale", "vi"));
    await page.reload();

    await page.locator('input[type="email"]').fill(
      `missing-${createUniqueId()}@example.com`
    );

    await page
      .locator('input[autocomplete="current-password"]')
      .fill("SyntheticWrongPassword123!");

    const login = page.waitForResponse(
      (response) =>
        response.url().endsWith("/auth/login")
    );

    await page.locator('button[type="submit"]').click();

    expect((await login).status()).toBe(401);

    await expect(
      page.getByText(
        "Email hoặc mật khẩu không chính xác.",
        { exact: false }
      )
    ).toBeVisible();

    await expect(page).toHaveURL(
      /\/student\?auth=login$/
    );

    await page.getByRole("button", {
      name: "Quên mật khẩu?",
    }).click();

    await expect(page).toHaveURL(
      /\/forgot-password\?workspace=student$/
    );
  }
);

test(
  "dedicated Student registration creates and verifies a real account then opens its workspace",
  async ({ page, request, baseURL }) => {
    test.setTimeout(120000);

    const email =
      `student-form-${createUniqueId()}@example.com`;

    const password = "SyntheticStudentPass123!";

    await page.addInitScript(() => localStorage.setItem("cm-locale", "vi"));
    // Open Student registration.
    await page.goto("/student?auth=login");

    await page.getByRole("button", {
      name: "Đăng ký ngay",
    }).click();

    await page.locator(
      'input[autocomplete="name"]'
    ).fill("Synthetic Student Form");

    await page.locator(
      'input[type="email"]'
    ).fill(email);

    await page
      .locator('input[autocomplete="new-password"]')
      .nth(0)
      .fill(password);

    await page
      .locator('input[autocomplete="new-password"]')
      .nth(1)
      .fill(password);

    await page.getByRole("checkbox").check();

    // Submit registration.
    const registration = page.waitForResponse(
      (response) =>
        response.url().endsWith("/auth/register")
    );

    await page.locator(
      'button[type="submit"]'
    ).click();

    expect((await registration).status()).toBe(201);

    await expect(
      page.getByRole("heading", {
        name: "Đăng ký thành công!",
      })
    ).toBeVisible();

    // Retrieve verification email from local Mailpit.
    const mailpit =
      env.E2E_MAILPIT_URL || "http://localhost:8025";

    const mailpitURL = new URL(mailpit);

    expect(
      ["localhost", "127.0.0.1"]
    ).toContain(mailpitURL.hostname);

    let fragment = "";

    await expect
      .poll(
        async () => {
          const response = await request.get(
            `${mailpit}/api/v1/messages`
          );

          if (!response.ok()) {
            return false;
          }

          const payload = await response.json();

          for (const mail of payload.messages || []) {
            const recipients = mail.To || [];

            const isTargetEmail = recipients.some(
              (to: { Address: string }) =>
                to.Address.toLowerCase() ===
                email.toLowerCase()
            );

            if (!isTargetEmail) {
              continue;
            }

            const detailResponse = await request.get(
              `${mailpit}/api/v1/message/${mail.ID}`
            );

            if (!detailResponse.ok()) {
              continue;
            }

            const detail = await detailResponse.json();

            const messageText = String(
              detail.Text || ""
            );

            const link = messageText.match(
              /https?:\/\/[^\s<>"']+\/verify-email#token=[A-Za-z0-9_-]+/
            );

            if (link) {
              fragment = new URL(link[0]).hash;
              return true;
            }
          }

          return false;
        },
        {
          timeout: 15000,
          message:
            "Waiting for Student verification email in Mailpit",
        }
      )
      .toBe(true);

    // Verify the account.
    await page.goto(
      `${baseURL}/verify-email${fragment}`
    );

    await expect(
      page.getByText(
        "Email đã được xác minh. Đăng nhập để tiếp tục."
      )
    ).toBeVisible();

    await page.addInitScript(() => localStorage.setItem("cm-locale", "en"));
    // Sign in using the verified account.
    await page.goto("/student?auth=login");

    await page.locator(
      'input[type="email"]'
    ).fill(email);

    await page.locator(
      'input[autocomplete="current-password"]'
    ).fill(password);

    const login = page.waitForResponse(
      (response) =>
        response.url().endsWith("/auth/login")
    );

    await page.locator(
      'button[type="submit"]'
    ).click();

    expect((await login).ok()).toBe(true);

    await expect(page).toHaveURL(
      /\/student$/
    );

    await expect(
      page.getByLabel("Full name", {
        exact: true,
      })
    ).toHaveValue("Synthetic Student Form");

    // Verify authenticated session survives reload.
    await page.reload();

    await expect(
      page.getByLabel("Full name", {
        exact: true,
      })
    ).toHaveValue("Synthetic Student Form");

    // Open CV workspace.
    await page.goto("/student?section=cvs");

    await expect(
      page.getByRole("heading", {
        name: "My CVs",
      })
    ).toBeVisible();

    // Sign out and verify backend logout.
    const logout = page.waitForResponse(
      (response) =>
        response.url().endsWith("/auth/logout")
    );

    await page.getByRole("button", {
      name: "Sign out",
      exact: true,
    }).click();

    expect((await logout).ok()).toBe(true);

    await expectStudentWorkspaceRequiresSignIn(page);
  }
);

test(
  "dedicated Student form rejects Employer accounts and revokes its login cookie",
  async ({ page }) => {
    await page.goto("/student?auth=login");

    await page.locator(
      'input[type="email"]'
    ).fill(
      "recruiter.techcorp@careermatch.local"
    );

    await page.locator(
      'input[autocomplete="current-password"]'
    ).fill("Password123!");

    const logout = page.waitForResponse(
      (response) =>
        response.url().endsWith("/auth/logout")
    );

    await page.locator(
      'button[type="submit"]'
    ).click();

    expect((await logout).ok()).toBe(true);

    await expect(page).toHaveURL(
      /\/student\?auth=login$/
    );

    await expectStudentWorkspaceRequiresSignIn(page);
  }
);


test("Student recovery variants support clean routes and strip tokens before verification", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cm-locale", "vi"));
  await page.goto("/resend-verification?workspace=student");
  await expect(page.getByRole("heading", { name: "Gửi lại email xác minh" })).toBeVisible();
  const token = "s".repeat(43);
  await page.route("**/api/v1/auth/verify-email", route => route.fulfill({ status: 200, json: { message: "Verified" } }));
  await page.goto(`/verify-email?workspace=student#token=${token}`);
  await expect(page.getByText("Email của bạn đã được xác minh thành công.", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/\/verify-email\?workspace=student$/);
  await page.goto(`/reset-password?workspace=student#token=${token}`);
  await expect(page.getByRole("heading", { name: "Đặt lại mật khẩu", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/reset-password\?workspace=student$/);
});
