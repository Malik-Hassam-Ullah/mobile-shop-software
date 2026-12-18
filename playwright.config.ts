import "dotenv/config";
const url = new URL(process.env.TEST_DATABASE_URL!);
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  url.pathname !== "/erp_test" ||
  url.search
)
  throw Error("Expected isolated local erp_test");
import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: existsSync(
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    )
      ? "msedge"
      : undefined,
  },
  webServer: {
    command:
      "pnpm db:migrate && pnpm exec tsx tests/browser-setup.ts && pnpm dev",
    env: { DATABASE_URL: url.href },
    url: "http://127.0.0.1:5173/api/v1/health/ready",
    timeout: 160000,
    reuseExistingServer: false,
  },
});
