import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const lab = "/projects/bond-to-bondi";
const article = "/blog/bond-to-bondi";

test("the Week 1 project post links the series, results and working lab", async ({
  page,
  request,
}) => {
  const theory = "/blog/regression-metrics-bias-variance";
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(theory);
  await page.locator('.article-series a[rel="next"]').click();
  await expect(page).toHaveURL(article);
  await expect(page.locator('.article-series a[rel="prev"]')).toHaveAttribute(
    "href",
    theory,
  );
  await expect(page.locator("h1")).toHaveText(
    "Bond to Bondi: Is Your Rent Fair? Is the Beach Safe?",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "index, follow",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /bond-to-bondi\.png$/,
  );
  await expect(page.locator(".article-project-link")).toHaveAttribute(
    "href",
    lab,
  );
  const body = page.locator(".prose");
  await expect(body).not.toContainText(/\[X\]|TODO|Fill in|Add one surprise/);
  await expect(body.locator(".katex")).toHaveCount(0);
  await expect(
    body.getByRole("link", { name: /NSW Beachwatch forecast/ }),
  ).toHaveAttribute("href", "https://beachwatch.nsw.gov.au/");
  await expect(
    body.getByRole("row", { name: /Weekly MAE/ }).getByRole("cell"),
  ).toHaveText(["$131.99", "$141.67"]);
  await expect(
    body.getByRole("row", { name: /False alarms/ }).getByRole("cell"),
  ).toHaveText(["157", "473"]);
  await expect(body.getByRole("table")).toHaveCount(2);
  for (const table of await body.locator(".article-table").all()) {
    expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  }
  for (const endpoint of ["/blog/feed.xml", "/sitemap.xml"]) {
    expect(await (await request.get(endpoint)).text()).toContain(
      "https://sntheaimaster.com" + article,
    );
  }
  await body.getByRole("link", { name: "FairRent" }).click();
  await expect(page).toHaveURL(lab + "#fairrent");
  await expect(page.locator("#fairrent")).toBeInViewport();
  await expect(page.locator("#fairrent")).toContainText("$744");
  await expect(page.locator('a[href="' + article + '"]')).toBeVisible();
});

test("Bond to Bondi shows its model limits and sources on mobile and desktop", async ({
  page,
}) => {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (/content.security.policy|violates the following/i.test(msg.text()))
      violations.push(msg.text());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    for (const path of [article, lab]) {
      const response = await page.goto(path);
      const headers = response!.headers();
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe(
        "strict-origin-when-cross-origin",
      );
      expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
      expect(headers["permissions-policy"]).toBe(
        "camera=(), microphone=(), geolocation=()",
      );
      expect(headers["content-security-policy"]).toContain(
        "frame-ancestors 'self'",
      );
      await expect(
        page.getByText(
          "Independent learning project. Not affiliated with or endorsed by the NSW Government, Beachwatch or the Bureau of Meteorology.",
        ),
      ).toBeVisible();
      await expect(
        page.getByText(
          "Changes made: data was filtered to Greater Sydney, cleaned and aggregated for modelling.",
        ),
      ).toBeVisible();
      await expect(
        page.locator('a[href="https://creativecommons.org/licenses/by/4.0/"]'),
      ).toHaveCount(3);
      await expect(
        page.getByText(/© State Government of NSW and NSW Department/),
      ).toBeVisible();
      await expect(page.getByText(/SILO climate data/)).toBeVisible();
      await expect(page.getByText(/Thank you to Matthew/)).toBeVisible();
      if (path === article) {
        const body = page.locator(".prose");
        for (const text of [
          "Parramatta (2150)",
          "$700",
          "$744",
          "$571 to $914",
          "$950",
        ]) {
          await expect(body).toContainText(text);
        }
      } else {
        await expect(page.getByLabel("Suburb or postcode")).toHaveValue(
          "Parramatta · 2150",
        );
        await expect(page.getByLabel("Your weekly rent")).toHaveValue("700");
        const rent = page.locator("#fairrent");
        for (const text of [
          "$445",
          "+$280",
          "−$48",
          "+$67",
          "$744",
          "$571",
          "$914",
          "$44 below estimate",
        ]) {
          await expect(rent).toContainText(text);
        }
        await expect(
          rent.getByText(
            /Everything runs in your browser. Nothing you type is stored or sent./,
          ),
        ).toBeVisible();
        await expect(
          rent.getByText(
            "An estimate from past rental bond data, not a valuation or financial advice.",
          ),
        ).toBeVisible();
        await page.getByRole("button", { name: "More bedrooms" }).click();
        await expect(rent).toContainText("$950");
        const notice = page.locator("#swimcast aside");
        await expect(notice).toHaveText(
          "Learning project, not official advice. It misses some unsafe days. Always check the official NSW Beachwatch forecast before swimming.",
        );
        await expect(
          notice.getByRole("link", { name: "NSW Beachwatch forecast" }),
        ).toHaveAttribute("href", "https://beachwatch.nsw.gov.au/");
        await page.locator("#rain").press("End");
        await expect(notice).toBeVisible();
      }
    }
  }
  expect(violations).toEqual([]);
});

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
  const location = page.url();
  const storage = await page.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage]),
  );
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
  expect(page.url()).toBe(location);
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).toEqual(storage);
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

test("motion keeps the rent, rainfall and threshold controls usable on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(lab);
  await page.getByRole("button", { name: "More bedrooms" }).click();
  await expect(page.locator("[data-total]")).toContainText("$950");
  await page.locator('[data-row="1"]').hover();
  await expect(page.locator('[data-bar="1"]')).toHaveAttribute(
    "data-focus",
    "true",
  );
  await page.locator('[data-bar="4"]').hover();
  await expect(page.locator('[data-row="4"]')).toHaveAttribute(
    "data-focus",
    "true",
  );
  const rain = page.locator("#swimcast canvas");
  await rain.scrollIntoViewIfNeeded();
  await expect(rain).toHaveAttribute("data-running", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(rain).toHaveAttribute("data-running", "false");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(rain).toHaveAttribute("data-running", "true");
  const threshold = page.locator("#threshold-control");
  await threshold.press("Home");
  await threshold.press("ArrowRight");
  await expect(threshold).toHaveValue("1");
  await expect(rain).toHaveAttribute("data-running", "false");
  await page.getByLabel("Polynomial degree").press("End");
  await expect(page.locator("#overfit")).toContainText("off scale");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(375);
});
