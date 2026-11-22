import { defineConfig } from "@playwright/test";
const baseURL=process.env.E2E_BASE_URL || "http://localhost:5173";
if(process.env.E2E_DISPOSABLE!=="1" || !["localhost","127.0.0.1"].includes(new URL(baseURL).hostname))throw new Error("Browser tests require E2E_DISPOSABLE=1 and an isolated localhost stack.");
export default defineConfig({
 testDir:"./e2e",testMatch:"**/*.e2e.ts",workers:1,retries:0,timeout:60000,
 reporter:[["list"],["html",{open:"never"}]],
 use:{baseURL,viewport:{width:1440,height:1000},screenshot:"only-on-failure",trace:"retain-on-failure",launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:["--no-sandbox"]}:{}},
});
