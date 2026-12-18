import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const lab = "/projects/bond-to-bondi";
test("the Sydney lab is reachable, calculates in the browser and exports a private share card", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 375, height: 860 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  for (const path of [
    "/",
    "/projects",
    "/blog/regression-metrics-bias-variance",
  ]) {
    await page.goto(path);
    await expect(page.locator('a[href="' + lab + '"]').first()).toBeVisible();
  }
  await page
    .locator('a[href="' + lab + '"]')
    .first()
    .click();
  await expect(page).toHaveURL(lab);
  await expect(page.locator("#methods")).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /bond-to-bondi.png$/,
  );
  await expect(page.getByRole("link", { name: /View code/ })).toHaveAttribute(
    "href",
    /ai-interview-prep.*week-01-bond-to-bondi/,
  );
  const api: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" || r.url().includes("/api/")) api.push(r.url());
  });
  const field = page.getByRole("combobox", { name: "Suburb or postcode" });
  await field.fill("2026");
  await field.press("Enter");
  await expect(field).toHaveValue(/Bondi/);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("House").click();
  await button("More bedrooms").click();
  await page.getByLabel("Your weekly rent").fill("1200");
  await expect(page.locator("#fairrent")).toContainText("3 bedrooms");
  await button("Play").click();
  await expect(page.locator("#training")).toContainText(/Epoch [1-9]/);
  await button("Pause").click();
  await page.getByLabel("Training snapshot").press("End");
  await expect(button("Replay")).toBeVisible();
  await page.getByLabel("Swim site").selectOption({ label: "Balmoral Baths" });
  const cloud = page.locator(
    '#swimcast svg[aria-label^="Schematic"] g[transform]',
  );
  await cloud.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const rect = await cloud.boundingBox();
  if (!rect) throw new Error("Rain cloud missing");
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y, { steps: 5 });
  await page.mouse.up();
  expect(Number(await page.locator("#rain").inputValue())).toBeGreaterThan(12);
  await page.locator("#threshold-control").press("End");
  await expect(page.locator("#threshold svg")).toHaveCount(100);
  await page.getByRole("slider", { name: "Polynomial degree" }).press("End");
  await expect(page.locator("#overfit")).toContainText("off scale");
  await expect(page.locator("[data-chapter]")).toHaveCount(6);
  await page.getByLabel("Show monthly exceedances").selectOption("2");
  await button("Next →").click();
  await expect(page.locator("#story")).toContainText("11–20");
  await button("Make my Sydney card").click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button("Download PNG").click(),
  ]);
  expect(download.suggestedFilename()).toBe("my-sydney.png");
  await button("Copy link").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "https://www.sntheaimaster.com" + lab,
  );
  expect(api).toEqual([]);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(lab);
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(scan.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
});
test("a missing model shows a retry control without invented results", async ({
  page,
}) => {
  await page.route("**/models/bond-to-bondi/swimcast.json", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto(lab);
  await expect(page.getByText(/model files could not load/)).toBeVisible();
  await expect(page.locator("#fairrent")).toHaveCount(0);
  await page.unroute("**/models/bond-to-bondi/swimcast.json");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.locator("#fairrent")).toBeVisible();
});
