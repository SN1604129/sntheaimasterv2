import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const additions: { slug: string; published?: boolean }[] = JSON.parse(readFileSync(new URL("../content/project-additions.json", import.meta.url), "utf8"));

const routes = [
  "/",
  "/projects",
  "/projects/university",
  "/projects/independent",
  "/projects/industry",
  "/projects/client",
  "/work-with-me",
  "/projects/truuth-document-forensics",
  "/projects/stix-eatery",
  "/projects/smart-financial-assistant",
  "/projects/healthcare-nlp",
  "/projects/smart-financial-assistant/demo",
  "/projects/healthcare-nlp/demo",
  "/projects/bond-to-bondi",
  "/projects/ros2-robot-vision",
  ...additions.filter((project) => project.published !== false).map((project) => `/projects/${project.slug}`),
  "/blog",
  "/blog/ai-for-small-business-sydney-2026",
  "/blog/bond-to-bondi",
  "/blog/regression-metrics-bias-variance",
  "/blog/two-years-at-macquarie-why-its-not-enough",
  "/blog/why-my-vision-language-model-missed-small-document-edits",
  "/resume",
  "/privacy",
];

test("all routes render semantic pages at 375px, 768px and 1440px without overflow", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status(), `${route} at ${width}px`).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      if (route === "/projects/bond-to-bondi") await page.locator("#methods").waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `${route} overflows at ${width}px`).toBe(false);
      await expect(page.locator("footer")).toContainText(
        "sudipta1604129@gmail.com",
      );
      if (
        route === "/" ||
        route === "/work-with-me" ||
        route === "/blog" ||
        route === "/projects"
      ) {
        await page.evaluate(() => document.fonts.ready);
        if (route === "/projects") {
          const clipped = await page.locator(".project-index-grid .project-visual").evaluateAll(
            (visuals) => visuals.filter((visual) => visual.scrollHeight > visual.clientHeight + 1)
              .map((visual) => visual.className),
          );
          expect(clipped, `Clipped project diagrams at ${width}px`).toEqual([]);
        }
        if (route === "/blog") {
          const lead = page.locator(".editorial-card-lead");
          const cover = await lead.locator(".article-card-cover").boundingBox();
          const heading = await lead.locator("h2").boundingBox();
          if (cover && heading) {
            expect(
              cover.x + cover.width <= heading.x || cover.y + cover.height <= heading.y,
              `Blog cover overlaps the headline at ${width}px`,
            ).toBe(true);
          }
        }
        await page.screenshot({
          path: `artifacts/${route === "/" ? "home" : route === "/work-with-me" ? "services" : route.slice(1)}-dark-${width}.png`,
          fullPage: true,
        });
      }
    }
  }
});

test("budget demo calculates locally, retries and clears stale explanations", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/demo", async (route) => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({
      kind: "budget", language: "bn",
      budget: { income: 5200, expenses: 3700, saved: 2400, goal: 12000 },
    });
    if (calls === 1) return route.fulfill({ status: 429, json: { error: "Try again later." } });
    await route.fulfill({ json: { summary: "৭ মাস লাগবে।", comparison: "৬ মাস লাগবে।" } });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Try live demo of Smart Financial Assistant" }).click();
  await expect(page).toHaveURL("/projects/smart-financial-assistant/demo");
  await expect(page.getByText("7 months", { exact: true })).toBeVisible();
  await expect(page.getByText("6 months", { exact: true })).toBeVisible();
  const savings = page.getByRole("slider", { name: "Already saved" });
  await savings.press("End");
  await expect(page.getByText("Reached").first()).toBeVisible();
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "বাংলা" }).click();
  expect(calls).toBe(0);
  const run = page.getByRole("button", { name: "Explain budget" });
  await run.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Try again later.");
  await run.click();
  await expect(page.locator("#analysis [lang=bn]")).toContainText("৭ মাস");
  await page.getByLabel("Example budget").selectOption("Shortfall");
  await expect(page.locator("#analysis")).not.toContainText("৭ মাস");
  await expect(page.getByText("No surplus")).toBeVisible();
  await expect(page.getByText("12 months")).toBeVisible();
  expect(calls).toBe(2);
});

test("clinical demo submits only a sample ID and language and highlights the extracted terms", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/demo", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ kind: "clinical", language: "en", note: "visit" });
    await route.fulfill({ json: {
      summary: "The patient denied fever.",
      entities: [
        { text: "fever", type: "Symptom", negated: true },
        { text: "headache", type: "Symptom", negated: false },
      ],
      relations: [{ source: "headache", link: "improved after", target: "rest" }],
    } });
  });
  await page.goto("/projects/healthcare-nlp");
  await page.getByRole("link", { name: "Try live demo of Healthcare NLP System" }).click();
  await expect(page).toHaveURL("/projects/healthcare-nlp/demo");
  await page.getByRole("button", { name: "Analyse note" }).click();
  await expect(page.locator("mark")).toHaveText(["headache", "fever"]);
  await expect(page.locator("#analysis")).toContainText("Negated");
  await expect(page.locator("#analysis")).toContainText("headache improved after rest");
  await page.getByLabel("Clinical example").selectOption("review");
  await expect(page.locator("mark")).toHaveCount(0);
  await expect(page.locator("#analysis")).not.toContainText("denied fever");
  await expect(page.getByText(/taking metformin/)).toBeVisible();
});

test("demo API rejects external origins, free text, oversized requests and invalid figures", async ({ request, baseURL }) => {
  const headers = { Origin: baseURL! };
  const sample = { kind: "clinical", language: "en", note: "visit" };
  const api = "/api/demo";
  expect((await request.post(api, { headers: { Origin: "https://example.org" }, data: {} })).status()).toBe(403);
  expect((await request.post(api, { headers, data: "plain text" })).status()).toBe(415);
  for (const data of [
    { ...sample, note: "New patient text" },
    { ...sample, prompt: "unrestricted input" },
    { ...sample, note: "a".repeat(1500) },
    { kind: "budget", language: "bn", budget: { income: 5200, expenses: -100, saved: 50, goal: 12000 } },
  ]) {
    const response = await request.post(api, { headers, data });
    expect(response.status()).toBe(400);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
  expect((await request.get("/projects/stix-eatery/demo")).status()).toBe(404);
});

test("small-business article has the supplied SEO metadata, matching FAQ schema and publication links", async ({ page, request }) => {
  const path = "/blog/ai-for-small-business-sydney-2026";
  await page.goto(path);
  await expect(page).toHaveTitle("AI for Small Business in Sydney: A Practical 2026 Guide");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /5 practical ways Sydney businesses/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://sntheaimaster.com${path}`);
  const imagePath = "/images/blog/ai-for-small-business-sydney-2026.png";
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `https://sntheaimaster.com${imagePath}`);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", `https://sntheaimaster.com${imagePath}`);
  const cover = page.locator(".article-cover img");
  await expect(cover).toBeVisible();
  await expect.poll(() => cover.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  await expect(page.locator(".article-faq h3")).toHaveCount(4);
  await expect(page.locator(".prose")).not.toContainText("SEO pack");
  await expect(page.locator(".prose")).not.toContainText("Tell me in the comments");
  const schemas = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent || "{}")));
  expect(schemas.find((schema) => schema["@type"] === "BlogPosting").datePublished).toBe("2026-11-18");
  expect(schemas.find((schema) => schema["@type"] === "BlogPosting").image).toBe(`https://sntheaimaster.com${imagePath}`);
  expect(schemas.find((schema) => schema["@type"] === "FAQPage").mainEntity).toHaveLength(4);
  await page.goto("/blog");
  const card = page.locator(".editorial-card").filter({ has: page.getByRole("heading", { name: "AI for Small Business in Sydney: A Practical 2026 Guide" }) });
  await expect(card.locator("img")).toBeVisible();
  expect((await request.get(imagePath)).headers()["content-type"]).toContain("image/png");
  expect(await (await request.get("/blog/feed.xml")).text()).toContain(`https://sntheaimaster.com${path}`);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(`https://sntheaimaster.com${path}`);
});

test("Week 1 renders the ML examples, copies Python and links both series posts", async ({ page, request }) => {
  const path = "/blog/regression-metrics-bias-variance";
  const previous = "/blog/two-years-at-macquarie-why-its-not-enough";
  const image = `https://sntheaimaster.com${path}/cover.png`;
  await page.goto(path);
  await expect(page.locator(".article-header .post-meta")).toHaveText("Crack AI Interviews · Week 1 Article");
  await expect(page.locator(".katex-display .katex-html")).toHaveCount(6);
  await expect(page.locator(".katex-error")).toHaveCount(0);
  await expect(page.locator(".article-table > table")).toHaveCount(3);
  await expect(page.locator(".article-question > strong + p")).toHaveCount(7);
  const code = page.locator("pre code.hljs.language-python");
  await expect(code).toHaveCount(2);
  await expect(code.first().locator(".hljs-keyword").first()).toHaveText("import");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy code" }).first().click();
  await expect(page.getByRole("button", { name: "Copied", exact: true })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await code.first().textContent());
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", image);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", image);
  expect((await request.get(`${path}/cover.png`)).headers()["content-type"]).toContain("image/png");
  for (const endpoint of ["/sitemap.xml", "/blog/feed.xml"]) {
    expect(await (await request.get(endpoint)).text()).toContain(`https://sntheaimaster.com${path}`);
  }
  await page.locator('.article-series a[rel="prev"]').click();
  await expect(page).toHaveURL(previous);
  await expect(page.locator(".article-header .post-meta")).toHaveText("Crack AI Interviews · Post 1 Article");
  await expect(page.locator('.article-series a[rel="next"]')).toHaveAttribute("href", path);
  await expect(page.locator(".article-table")).toHaveCount(1);
});

test("mobile navigation, keyboard focus and persistent theme work", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page.getByRole("button", { name: "Close navigation" }),
  ).toHaveAttribute("aria-expanded", "true");
  const mobile = page.getByRole("navigation", { name: "Mobile navigation" });
  const projects = mobile.getByRole("button", { name: "Projects" });
  await expect(projects).toHaveAttribute("aria-expanded", "false");
  await projects.click();
  await expect(projects).toHaveAttribute("aria-expanded", "true");
  await mobile.getByRole("link", { name: "University Projects" }).click();
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL("/projects/university");
  await expect(page.locator("h1")).toHaveText("University Projects");
});

test("WCAG AA checks pass on every route in dark and light mode", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const theme of ["dark", "light"]) {
    await page.addInitScript(
      (value) => localStorage.setItem("portfolio-theme", value),
      theme,
    );
    for (const route of routes) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      if (route === "/projects/bond-to-bondi") await page.locator("#methods").waitFor();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        results.violations,
        `${route}, ${theme}: ${JSON.stringify(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })))}`,
      ).toEqual([]);
    }
  }
});

async function fillEnquiry(page: Page) {
  await page.getByLabel("Name", { exact: false }).fill("Test Visitor");
  await page.getByLabel("Email", { exact: false }).fill("visitor@example.com");
  await page.getByLabel("Business / Organisation").fill("Sample business");
  await page
    .getByLabel("Project details", { exact: false })
    .fill(
      "A source-grounded support assistant for a synthetic knowledge base.",
    );
}

test("form validates required fields, preserves input on failure and succeeds only on provider acceptance", async ({
  page,
}) => {
  await page.goto("/work-with-me?service=AI%20chatbot%2Fagent#enquiry");
  await expect(page.getByLabel("Service needed")).toHaveValue(
    "AI chatbot/agent",
  );
  await page.getByRole("button", { name: "Send project enquiry" }).click();
  await expect(page.getByText("Please enter your name.")).toBeVisible();
  await expect(
    page.getByText("Please enter your email address."),
  ).toBeVisible();
  await expect(
    page.getByText("Tell me a little about your project."),
  ).toBeVisible();
  await expect(page.getByLabel("Name", { exact: false })).toBeFocused();
  await fillEnquiry(page);

  let calls = 0;
  await page.route("https://api.web3forms.com/submit", async (route) => {
    calls++;
    const payload = route.request().postDataJSON();
    expect(payload.subject).toBe("New Website Enquiry – AI chatbot/agent");
    expect(payload.botcheck).toBe(false);
    expect(payload.replyto).toBe("visitor@example.com");
    await new Promise((resolve) => setTimeout(resolve, 150));
    await route.fulfill({
      status: calls === 1 ? 422 : 200,
      contentType: "application/json",
      body: JSON.stringify({ success: calls !== 1 }),
    });
  });
  await page.getByRole("button", { name: "Send project enquiry" }).click();
  await expect(page.locator(".form-error-notice")).toContainText(
    "Your enquiry could not be sent.",
  );
  await expect(page.getByLabel("Name", { exact: false })).toHaveValue(
    "Test Visitor",
  );
  await page.getByRole("button", { name: "Send project enquiry" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Thanks! I'll reply within 24 hours.",
  );
  expect(calls).toBe(2);
});

test("network failure allows retry and the honeypot prevents submission", async ({
  page,
}) => {
  await page.goto("/work-with-me#enquiry");
  await fillEnquiry(page);
  let calls = 0;
  await page.route("https://api.web3forms.com/submit", async (route) => {
    calls++;
    await route.abort("failed");
  });
  await page.locator("#botcheck").evaluate((input: HTMLInputElement) => {
    input.checked = true;
  });
  await page.getByRole("button", { name: "Send project enquiry" }).click();
  expect(calls).toBe(0);
  await page.locator("#botcheck").evaluate((input: HTMLInputElement) => {
    input.checked = false;
  });
  await page.getByRole("button", { name: "Send project enquiry" }).click();
  await expect(page.locator(".form-error-notice")).toContainText(
    "Your enquiry could not be sent.",
  );
  await expect(page.getByLabel("Email", { exact: false })).toHaveValue(
    "visitor@example.com",
  );
});

test("resume, SEO endpoints, missing routes and legacy redirects respond correctly", async ({
  request,
}) => {
  const pdf = await request.get("/Sudipta-Nath-Resume.pdf");
  expect(pdf.ok()).toBe(true);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
  expect(await (await request.get("/robots.txt")).text()).toContain(
    "sntheaimaster.com/sitemap.xml",
  );
  const og = await request.get("/opengraph-image");
  expect(og.ok()).toBe(true);
  expect(og.headers()["content-type"]).toContain("image/png");
  const feed = await request.get("/blog/feed.xml");
  expect(feed.status()).toBe(200);
  expect(feed.headers()["content-type"]).toContain("application/rss+xml");
  const feedBody = await feed.text();
  expect(feedBody).toContain("/blog/why-my-vision-language-model-missed-small-document-edits");
  expect((await request.get("/brand/sn-the-ai-master-dark.svg")).status()).toBe(
    200,
  );
  expect((await request.get("/projects/missing-project")).status()).toBe(404);
  expect((await request.get("/unknown")).status()).toBe(404);
  const contact = await request.get("/contact", { maxRedirects: 0 });
  expect(contact.status()).toBe(308);
  expect(contact.headers().location).toBe("/work-with-me#enquiry");
  const research = await request.get("/research", { maxRedirects: 0 });
  expect(research.status()).toBe(308);
  expect(research.headers().location).toBe("/#projects");
});

test("university projects lead the homepage and the project index filters by real work", async ({
  page,
}) => {
  await page.goto("/");
  expect((await page.locator(".featured-grid h3").allTextContents()).slice(0, 3).map((title) => title.trim())).toEqual([
    "Smart Financial Assistant",
    "Healthcare NLP System",
    "ROS2 Robot Vision & Navigation",
  ]);
  await expect(page.locator("#projects").getByRole("heading", { name: "Infectious-Disease Recognition" })).toBeVisible();
  await page.getByRole("link", { name: "View Projects", exact: true }).click();
  await expect(page).toHaveURL("/projects");
  const categories = page.getByRole("navigation", { name: "Project categories" });
  await expect(categories.getByRole("link")).toHaveText([
    "All projects", "University", "Independent", "Industry", "Client",
  ]);
  const names = {
    University: ["Smart Financial Assistant", "Healthcare NLP System", "ROS2 Robot Vision & Navigation", "Infectious-Disease Recognition"],
    Independent: ["Bond to Bondi", "NeMA-LC / NeMA-Lite", "StressTwinNet"],
    Industry: ["Truuth Document Forensics Pipeline"],
    Client: ["Stix Eatery Platform", "Ready to Study Website"],
  };
  for (const [name, titles] of Object.entries(names)) {
    const section = page.getByRole("region", { name: name + " projects" });
    for (const title of titles) await expect(section.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
  for (const [name, titles] of Object.entries(names)) {
    const tab = categories.getByRole("link", { name, exact: true });
    await tab.click();
    await expect(page).toHaveURL("/projects/" + name.toLowerCase());
    await expect(tab).toHaveAttribute("aria-current", "page");
    await expect(page.locator("h1")).toHaveText(name + " Projects");
    await expect(page.locator(".projects-group")).toHaveCount(1);
    await expect(page.locator(".projects-group h2")).toHaveText(titles);
  }
  await page.getByRole("heading", { name: "Ready to Study Website" }).getByRole("link").click();
  await expect(page.getByRole("heading", { name: "My Role & AI Delivery", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Visit Ready to Study" })).toHaveAttribute("href", "https://www.readytostudy.org/");
  await expect(page.locator("#role")).toContainText("chatbot support");
});

test("blog search, topic filtering and article links work for published posts", async ({
  page,
}) => {
  await page.goto("/blog");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Inside the build.",
  );
  await page.getByLabel("Search articles").fill("no-matching-article");
  await expect(page.getByText("No articles match yet.")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Search articles").fill("vision-language model missed");
  await page
    .getByRole("button", { name: "Multimodal AI", exact: true })
    .click();
  await expect(page.locator(".editorial-card")).toHaveCount(1);
  await page.locator(".editorial-card .text-link").click();
  await expect(page).toHaveURL(
    /why-my-vision-language-model-missed-small-document-edits/,
  );
  await expect(
    page.getByRole("link", { name: "Explore the project behind this note" }),
  ).toHaveAttribute("href", "/projects/truuth-document-forensics");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy article link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("https://sntheaimaster.com/blog/why-my-vision-language-model-missed-small-document-edits");
});

test("the Projects menu supports keyboard and pointer navigation", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const trigger = nav.getByRole("button", { name: "Projects" });
  const menu = nav.locator("#desktop-project-links");
  await expect(menu).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu.getByRole("link")).toHaveText([
    "All Projects", "University Projects", "Independent Projects", "Industry Projects", "Client Projects",
  ]);
  await page.keyboard.press("Tab");
  await expect(menu.getByRole("link", { name: "All Projects" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(menu).toBeHidden();
  await trigger.click();
  await page.locator("h1").click();
  await expect(menu).toBeHidden();
  await trigger.click();
  await menu.getByRole("link", { name: "Independent Projects" }).click();
  await expect(page).toHaveURL("/projects/independent");
  await expect(menu).toBeHidden();
  await page.reload();
  await expect(page.locator(".projects-group")).toContainText("Bond to Bondi");
  await page.getByRole("link", { name: /Open the lab/ }).click();
  await expect(page).toHaveURL("/projects/bond-to-bondi");
  await page.locator(".back-link").click();
  await expect(page).toHaveURL("/projects/independent");
});
