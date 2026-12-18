import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("receive stock, sell one, reload and print invoice, check inventory and drawer", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(12000);
  const sku = "USB" + Date.now();
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  const commit = async (label: string) => {
    await btn(label).click();
    await btn("Confirm").click();
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 10000 });
  };
  await page.goto("/");
  await field("Select Branch").selectOption("B03");
  await field("Select Role").selectOption("Owner");
  await field("Email address or username").fill("owner");
  await field("Password").fill(
    readFileSync(".local/demo.txt", "utf8").split("Password ")[1],
  );
  await btn("Sign in").click();
  await link("Cash register").click();
  await expect(btn("Open shift")).toBeVisible();
  await field("Opening float (PKR)").fill("100");
  await commit("Open shift");
  await expect(
    page.getByRole("heading", { name: "Register open" }),
  ).toBeVisible();
  await link("Inventory").click();
  await link("+ Add product").click();
  await field("Product name").fill(sku);
  await field("SKU").fill(sku);
  await field("Category").fill("Cables");
  await field("Brand").fill("Fixture");
  await page.getByRole("combobox", { name: "Tracking" }).selectOption("QTY");
  await field("Selling price (PKR)").fill("25.50");
  await commit("Save product");
  await link("Receive stock →").click();
  await page
    .getByRole("combobox", { name: "Product", exact: true })
    .selectOption({ label: sku + " · " + sku });
  await field("Quantity").fill("3");
  await field("Supplier").fill("Test supply");
  await field("Supplier invoice").fill(sku);
  await field("Unit cost (PKR)").fill("10");
  await commit("Receive & post purchase");
  await expect(page.locator(".invoice")).toContainText("Rs 30");
  await link("Point of sale").click();
  await field("Scan or search").fill(sku);
  await page.locator(".pick").first().click();
  await commit("Complete sale");
  await page.reload();
  await expect(page.locator(".invoice")).toContainText("Rs 25.50");
  await page.emulateMedia({ media: "print" });
  await expect(btn("Print")).toBeHidden();
  await page.screenshot({ path: info.outputPath("print.png") });
  await page.emulateMedia({ media: "screen" });
  await link("Inventory").click();
  await field("Search inventory").fill(sku);
  await expect(
    page.locator("tbody tr").first().locator("td").nth(4),
  ).toHaveText("2");
  await link("Cash register").click();
  await expect(page.locator("article").first()).toContainText("Rs 125.50");
  await field("Counted cash (PKR)").fill("125.50");
  await commit("Close register");
  await expect(btn("Open shift")).toBeVisible();
});
