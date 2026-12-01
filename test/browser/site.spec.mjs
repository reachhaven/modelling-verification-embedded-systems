import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const chapters = readdirSync(new URL("../../src/content/docs/script/", import.meta.url))
  .filter((file) => file.endsWith(".md"))
  .map((file) => file.replace(/\.md$/, ""))
  .sort();

/**
 * Opens every collapsed block of the page, then checks that the page is no wider than the viewport. It measures only
 * once the page has loaded and its fonts are ready, also the fonts that the opened blocks need, because a fallback
 * font sets text at another width.
 */
async function expectFitsWithEveryBlockOpen(page) {
  await page.waitForLoadState("load");
  const { pageWidth, viewportWidth } = await page.evaluate(async () => {
    await document.fonts.ready;
    for (const details of document.querySelectorAll("details")) details.open = true;
    // Laying out the opened blocks starts loading the fonts they use, which `document.fonts.ready` then waits for.
    void document.documentElement.offsetWidth;
    await document.fonts.ready;
    return { pageWidth: document.documentElement.scrollWidth, viewportWidth: window.innerWidth };
  });
  expect(pageWidth, "page width with every <details> open").toBeLessThanOrEqual(viewportWidth);
}

test("the course has its nine chapters, and the home page leads into the first", async ({ page }) => {
  expect(chapters).toHaveLength(9);
  await page.goto("./");
  await page.getByRole("link", { name: "Start with Chapter 1" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^1 · /);
});

for (const chapter of chapters) {
  test(`${chapter}: formulas and diagrams are rendered, and the page fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`script/${chapter}/`);
    const content = page.locator(".sl-markdown-content");
    expect(await content.locator("section.slide").count()).toBeGreaterThanOrEqual(8);
    expect(await content.locator(".katex").count()).toBeGreaterThan(0);
    expect(await content.locator('svg[id^="mermaid"]').count()).toBeGreaterThan(0);
    // A formula KaTeX could not parse, or a diagram Mermaid could not draw, is left behind as source text.
    await expect(content.locator(".katex-error, code.language-mermaid, code.language-math")).toHaveCount(0);
    await expectFitsWithEveryBlockOpen(page);
  });

  test(`${chapter}: the self-test fits a phone with every explanation open`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`tests/${chapter}/`);
    await expect(page.locator("quiz-question details")).toHaveCount(8);
    await expectFitsWithEveryBlockOpen(page);
  });

  test(`${chapter}: the slide deck shows one slide at a time and moves with the keyboard`, async ({ page }) => {
    await page.goto(`slides/${chapter}/`);
    const slides = page.locator(".reveal .slides > section");
    expect(await slides.count()).toBeGreaterThanOrEqual(9);
    await expect(slides.nth(0)).toHaveClass(/present/);
    await page.keyboard.press("ArrowRight");
    await expect(slides.nth(1)).toHaveClass(/present/);
    await expect(page).toHaveURL(/#\/1$/);
    // Script-only prose between the slides must not leak into the deck.
    await expect(page.locator(".reveal .slides > :not(section)").first()).toBeHidden();
  });

  test(`${chapter}: the test accepts each right answer and counts them`, async ({ page }) => {
    await page.goto(`tests/${chapter}/`);
    const questions = page.locator("quiz-question");
    await expect(questions).toHaveCount(8);
    await expect(page.locator("quiz-score")).toHaveText("0 of 8 answered correctly");

    const first = questions.nth(0);
    const right = Number(await first.getAttribute("answer"));
    await first.getByRole("button").nth(right % 3).click();
    await expect(first.getByRole("status")).toHaveText("Not yet. Try another answer.");

    for (const question of await questions.all()) {
      const answer = Number(await question.getAttribute("answer"));
      await question.locator("ol").getByRole("button").nth(answer - 1).click();
      await expect(question.getByRole("status")).toHaveText("Correct.");
      await expect(question.locator("details")).toHaveAttribute("open", "");
    }
    await expect(page.locator("quiz-score")).toHaveText("8 of 8 answered correctly");
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("a slide deck shows its slides one below the other", async ({ page }) => {
    await page.goto(`slides/${chapters[0]}/`);
    const slides = page.locator(".reveal .slides > section");
    const count = await slides.count();
    expect(count).toBeGreaterThanOrEqual(9);
    for (const index of [0, 1, count - 1]) {
      await expect(slides.nth(index)).toBeVisible();
      await expect(slides.nth(index)).toHaveText(/\w/);
    }
    const [first, second] = [await slides.nth(0).boundingBox(), await slides.nth(1).boundingBox()];
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1);
    await expect(page.locator(".reveal .deck-hint")).toBeHidden();
  });
});

test("a question whose answer is not one of its options stays plain text, with one warning", async ({ page }) => {
  const warnings = [];
  page.on("console", (message) => {
    if (message.type() === "warning" && message.text().startsWith("quiz-question")) warnings.push(message.text());
  });
  await page.goto(`tests/${chapters[0]}/`);
  await page.evaluate(() => {
    for (const answer of ["0", "4", "two"]) {
      const question = document.createElement("quiz-question");
      question.className = "broken";
      question.setAttribute("answer", answer);
      question.innerHTML = "<p>Which?</p><ol><li>One</li><li>Two</li><li>Three</li></ol>";
      document.querySelector("main").append(question);
    }
  });
  const broken = page.locator("quiz-question.broken");
  await expect(broken).toHaveCount(3);
  await expect(broken.getByRole("button")).toHaveCount(0);
  await expect(broken.locator("li").first()).toHaveText("One");
  await expect.poll(() => warnings.length).toBe(3);
});

test("the sidebar names each slide deck after its chapter", async ({ page }) => {
  await page.goto(`script/${chapters[1]}/`);
  const title = (await page.getByRole("heading", { level: 1 }).textContent()).trim();
  await expect(page.locator(`nav a[href$="/slides/${chapters[1]}/"]`)).toHaveText(title);
});

test("the field today sits in the sidebar between the lab and the credits, is dated, and fits a phone", async ({
  page,
}) => {
  await page.goto("script/02-transition-systems/");
  const sidebar = page.locator('nav[aria-label="Main"]');
  const links = await sidebar.locator("a").evaluateAll((anchors) => anchors.map((anchor) => anchor.pathname));
  const position = (path) => links.findIndex((pathname) => pathname.endsWith(path));
  expect(position("/lab/01-verify-typescript/")).toBeGreaterThanOrEqual(0);
  expect(position("/lab/01-verify-typescript/")).toBeLessThan(position("/research/"));
  expect(position("/research/")).toBeLessThan(position("/credits/"));

  await sidebar.getByRole("link", { name: "The field today" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The field today");
  const content = page.locator(".sl-markdown-content");
  await expect(content).toContainText("as of December 2026");
  // Every entry of the reference lists, which follow the level-3 headings, carries a link to its source.
  const references = content.locator(".level-h3 ~ ul > li");
  expect(await references.count()).toBeGreaterThanOrEqual(40);
  for (const reference of await references.all()) {
    await expect(reference.locator("a").first()).toHaveAttribute("href", /^https:\/\//);
  }

  await page.setViewportSize({ width: 390, height: 800 });
  await expectFitsWithEveryBlockOpen(page);
});

test("the lab and the credits are reachable from the sidebar", async ({ page }) => {
  await page.goto("script/02-transition-systems/");
  await page.getByRole("link", { name: "Sources, credits and licence" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sources, credits and licence");
  await expect(page.locator(".sl-markdown-content")).toContainText("not affiliated with");
  await page.goto("lab/01-verify-typescript/");
  await expect(page.locator(".sl-markdown-content")).toContainText("mves-check");
});
