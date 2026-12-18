import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
for (const width of [360, 390, 768, 1024, 1440]) {
  test("portal at " + width, async ({ page }, info) => {
    let refreshes = 0;
    page.on("request", (req) => {
      if (req.url().endsWith("/auth/refresh")) refreshes++;
    });
    const admin = width > 800;
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    await page.getByLabel("Select Branch").selectOption(admin ? "*" : "B01");
    await page
      .getByLabel("Select Role")
      .selectOption(admin ? "Owner" : "Manager");
    await page.getByLabel("Show password").click();
    await expect(page.locator("#password")).toHaveAttribute("type", "text");
    await page.getByLabel("Hide password").click();
    await page.screenshot({
      path: info.outputPath("login.png"),
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page
      .getByLabel("Email address or username")
      .fill(admin ? "owner@demo.example" : "b01");
    await page
      .locator("#password")
      .fill(readFileSync(".local/demo.txt", "utf8").split("Password ")[1]);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator(".rows a")).toHaveCount(admin ? 10 : 1);
    await page.screenshot({
      path: info.outputPath("portal.png"),
      fullPage: true,
    });
    await page.locator(".rows a").first().click();
    await expect(page.getByText("MAIN")).toBeVisible();
    await page.reload();
    await expect(page.getByText("MAIN")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByLabel("Sign out").click();
    await expect(page.getByLabel("Email address or username")).toBeVisible();
    expect(refreshes).toBe(0);
  });
}
