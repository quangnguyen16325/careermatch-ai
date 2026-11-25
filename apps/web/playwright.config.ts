import { defineConfig } from "@playwright/test";

// Read Node.js environment variables without requiring @types/node.
type RuntimeGlobal = typeof globalThis & {
  process?: {
    env?: Record<string, string | undefined>;
  };
};

const env =
  (globalThis as RuntimeGlobal).process?.env ?? {};

const baseURL =
  env.E2E_BASE_URL || "http://localhost:5173";

const hostname = new URL(baseURL).hostname;

// Protect against accidentally running browser tests
// against a non-disposable or remote environment.
if (
  env.E2E_DISPOSABLE !== "1" ||
  !["localhost", "127.0.0.1"].includes(hostname)
) {
  throw new Error(
    "Browser tests require E2E_DISPOSABLE=1 and an isolated localhost stack."
  );
}

const executablePath =
  env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: "./e2e",

  testMatch: "**/*.e2e.ts",

  workers: 1,

  retries: 0,

  timeout: 60_000,

  reporter: [
    ["list"],
    ["html", { open: "never" }],
  ],

  use: {
    baseURL,

    viewport: {
      width: 1440,
      height: 1000,
    },

    screenshot: "only-on-failure",

    trace: "retain-on-failure",

    launchOptions: executablePath
      ? {
          executablePath,
          args: ["--no-sandbox"],
        }
      : {},
  },
});