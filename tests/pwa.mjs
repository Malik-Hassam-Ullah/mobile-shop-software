import { preview } from "vite";
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const server = await preview({
  root: "apps/web",
  preview: { host: "127.0.0.1", port: 5184, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({
    channel: existsSync(
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    )
      ? "msedge"
      : undefined,
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:5184/login");
  await page.waitForFunction(
    async () => !!(await navigator.serviceWorker.getRegistration())?.active,
    undefined,
    { timeout: 15000 },
  );
  await page.reload();
  const paths = await page.evaluate(async () => {
    const urls = [];
    for (const key of await caches.keys())
      for (const req of await (await caches.open(key)).keys())
        urls.push(new URL(req.url).pathname);
    return urls;
  });
  assert(paths.includes("/offline.html"));
  assert(paths.includes("/manifest.webmanifest"));
  assert(!paths.some((p) => p.startsWith("/api")));
  await context.setOffline(true);
  await page.goto("http://127.0.0.1:5184/admin/dashboard");
  await page.getByText("You’re offline").waitFor({ timeout: 10000 });
  console.log(
    "PWA offline navigation passed. Cache contains static assets only.",
  );
} finally {
  await browser?.close();
  await server.close();
}
