import { expect, test, type Page } from "@playwright/test";

const workLinks = [
  ["Snode", "/work/snode"],
  ["Coffeeting", "/work/coffeeting"],
  ["Matching Admin", "/work/matching-admin"],
  ["Moum", "/work/moum"],
  ["Butlerlee", "/work/butlerlee"],
] as const;

const independentLinks = [["Touchpoint", "/work/touchpoint"]] as const;

const projectLinks = [...workLinks, ...independentLinks] as const;

const routes = projectLinks.map(([, route]) => route);

// Oldest first: the order the landing island walks through.
const islandOrder = ["Butlerlee", "Moum", "Coffeeting", "Matching Admin", "Snode", "Touchpoint"];

const pageRoutes = ["/work", ...routes, "/career", "/this-page-does-not-exist"];

function cards(page: Page) {
  return page.locator(".project-list .project-card");
}

async function openCard(page: Page, name: string) {
  await page.getByRole("link", { name: `${name} 프로젝트 보기` }).click();
}

function currentSlide(page: Page) {
  return page.locator(".work-deck-count b");
}

test("Work page CTA, project journey, and PDF are available", async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work");

  await expect(page.getByRole("heading", { name: /비용·매출을 숫자로 증명하는 0→1 PM/ })).toBeVisible();
  const footer = page.locator(".site-footer");
  await expect(footer.getByRole("link", { name: "CONTACT" })).toHaveAttribute(
    "href",
    "mailto:snfltptkd91@gmail.com",
  );
  await expect(footer.getByRole("link", { name: "PDF" })).toHaveAttribute(
    "href",
    "/dokyum-kim-portfolio.pdf",
  );
  await expect(page.locator('.site-header a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('.site-header a[href$=".pdf"]')).toHaveCount(0);

  await openCard(page, "Snode");
  await expect(page).toHaveURL(/\/work\/snode$/);
  await page.getByRole("link", { name: "다음 프로젝트 Coffeeting" }).click();
  await expect(page).toHaveURL(/\/work\/coffeeting$/);

  const pdf = await request.get("/dokyum-kim-portfolio.pdf");
  expect(pdf.ok()).toBeTruthy();
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
});

test("every Work page card opens its project on the first activation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [name, route] of projectLinks) {
    await page.goto("/work");
    await openCard(page, name);
    await expect(page).toHaveURL(new RegExp(`${route}$`));
  }
});

test("all project routes render and the old Snode slug redirects", async ({ page }) => {
  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.ok()).toBeTruthy();
    await expect(page.locator("main.work-page")).toBeVisible();
  }

  await page.goto("/work/snod");
  await expect(page).toHaveURL(/\/work\/snode$/);
});

test("Career shows employment from 2018 before independent projects", async ({ page }) => {
  await page.goto("/career");
  await expect(page.getByRole("heading", { name: "2018 — NOW" })).toBeVisible();

  const history = page.locator(".career-history");
  for (const company of ["서우노드", "커피팅주식회사", "프라우들리", "룩코", "올스케이프"]) {
    await expect(history.getByRole("heading", { name: company })).toBeVisible();
  }
  await expect(history).not.toContainText("피그위");
  await expect(history).not.toContainText("Touchpoint");

  const independent = page.locator("#independent");
  await expect(independent).toContainText("INDEPENDENT");
  await expect(independent.getByRole("heading", { name: "Touchpoint" })).toBeVisible();
  await expect(independent.getByRole("heading", { name: "피그위" })).toBeVisible();
  await expect(independent.getByRole("link", { name: "Touchpoint 프로젝트 보기" })).toHaveAttribute(
    "href",
    "/work/touchpoint",
  );
  const historyBox = await history.boundingBox();
  const independentBox = await independent.boundingBox();
  expect(independentBox!.y).toBeGreaterThan(historyBox!.y + historyBox!.height - 1);

  await expect(page.getByText("서울시립대학교")).toBeVisible();
});

test("the bar sits where the island's bar sits and reaches Work, Career and the island", async ({
  page,
}) => {
  for (const route of ["/work", "/work/snode", "/career"]) {
    await page.goto(route);
    const bar = page.locator(".site-header");
    const viewport = page.viewportSize()!;
    const box = (await bar.boundingBox())!;
    expect([box.x, box.y, box.height, viewport.width - box.x - box.width]).toEqual([12, 12, 52, 12]);
    await expect(bar).toHaveCSS("position", "fixed");
    await expect(bar).toHaveCSS("border-radius", "16px");
    await expect(bar.getByRole("link", { name: "Dokyum Kim 홈" })).toHaveAttribute("href", "/");
    await expect(bar.getByRole("link", { name: "WORK" })).toHaveAttribute("href", "/work");
    await expect(bar.getByRole("link", { name: "CAREER" })).toHaveAttribute("href", "/career");
    await expect(bar.getByRole("button")).toHaveCount(0);
  }

  await page.locator(".site-header").getByRole("link", { name: "WORK" }).click();
  await expect(page).toHaveURL(/\/work$/);
  for (const [name, route] of workLinks) {
    await expect(page.getByRole("link", { name: `${name} 프로젝트 보기` })).toHaveAttribute("href", route);
  }
});

test("the bar marks the section the visitor is in", async ({ page }) => {
  const bar = page.locator(".site-header");

  await page.goto("/work");
  await expect(bar.getByRole("link", { name: "WORK" })).toHaveAttribute("aria-current", "page");
  await expect(bar.getByRole("link", { name: "CAREER" })).not.toHaveAttribute("aria-current");

  await page.goto("/work/moum");
  await expect(bar.getByRole("link", { name: "WORK" })).toHaveAttribute("aria-current", "true");

  await page.goto("/career");
  const career = bar.getByRole("link", { name: "CAREER" });
  await expect(career).toHaveAttribute("aria-current", "page");
  await expect(career).toHaveCSS("background-color", "rgb(246, 241, 231)");
  await expect(career).toHaveCSS("color", "rgb(27, 28, 32)");
});

test("project logos keep their proportions and Korean titles wrap by word", async ({ page }) => {
  const aspectRatioWarnings: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("either width or height modified")) {
      aspectRatioWarnings.push(message.text());
    }
  });

  await page.goto("/work");
  await page.waitForTimeout(300);
  expect(aspectRatioWarnings).toEqual([]);

  await page.goto("/work/touchpoint");
  const wordBreak = await page.locator(".work-hero h1").evaluate((element) =>
    getComputedStyle(element).getPropertyValue("word-break"),
  );
  expect(wordBreak).toBe("keep-all");
});

test("social metadata uses the configured local origin", async ({ page }) => {
  await page.goto("/work/touchpoint");

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "http://127.0.0.1:4173/work/touchpoint",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /^http:\/\/127\.0\.0\.1:4173\//,
  );
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    "content",
    /^http:\/\/127\.0\.0\.1:4173\//,
  );
});

test("visitor footer stays usable when Redis is unavailable", async ({ page }) => {
  await page.route("**/api/visitors", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"count":null}',
    }),
  );
  await page.goto("/work");
  await expect(page.locator(".site-visitor")).toContainText("VISITORS —");
});

test("every page keeps its content inside the viewport and the bar's links apart", async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 400, height: 860 },
    { width: 320, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    for (const route of pageRoutes) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${route} at ${viewport.width}`).toBeLessThanOrEqual(0);

      const boxes = await page.locator(".site-header a").evaluateAll((links) =>
        links.map((link) => {
          const { left, right } = link.getBoundingClientRect();
          return { left, right };
        }),
      );
      expect(boxes).toHaveLength(3);
      expect(boxes[0].left).toBeGreaterThanOrEqual(0);
      expect(boxes[2].right).toBeLessThanOrEqual(viewport.width);
      for (let index = 1; index < boxes.length; index += 1) {
        expect(boxes[index].left, `${route} at ${viewport.width}`).toBeGreaterThanOrEqual(
          boxes[index - 1].right,
        );
      }
    }
  }

  await page.goto("/work");
  await page.locator(".site-header").getByRole("link", { name: "CAREER" }).click();
  await expect(page).toHaveURL(/\/career$/);
});

test("mobile cards stack in one column with their text in view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work");
  const first = cards(page).first();
  await expect(first.getByRole("heading", { level: 2 })).toHaveText("Butlerlee");
  await expect(first.locator(".project-card-line")).toBeVisible();
  const boxes = await Promise.all((await cards(page).all()).map((card) => card.boundingBox()));
  expect(new Set(boxes.map((box) => Math.round(box!.x))).size).toBe(1);
});

test("every page is set in Pretendard, labels and titles alike", async ({ page }) => {
  await page.goto("/work");
  for (const selector of [".page-eyebrow", ".work-index-head h1", ".site-wordmark", ".site-footer"]) {
    const font = await page.locator(selector).first().evaluate(
      (element) => getComputedStyle(element).fontFamily,
    );
    expect(font, selector).toContain("Pretendard");
    expect(font, selector).not.toContain("Geist Mono");
  }
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(246, 241, 231)");
  await expect(page.locator(".landing-masthead")).toHaveCount(0);
});

test("Work page head rises in once and is reduced-motion safe", async ({ page }) => {
  await page.goto("/work");
  const head = page.locator(".work-index-head");
  await expect(head).toHaveCSS("animation-name", "page-rise");
  await expect(head).toHaveCSS("animation-iteration-count", "1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(head).toHaveCSS("animation-duration", "0s");
  await expect(head).toHaveCSS("opacity", "1");
});

test("Work cards keep one grid: three even columns, each card with its hashtags", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work");
  await expect(cards(page)).toHaveCount(projectLinks.length);
  const boxes = await Promise.all((await cards(page).all()).map((card) => card.boundingBox()));
  expect(new Set(boxes.map((box) => Math.round(box!.x))).size).toBe(3);
  expect(new Set(boxes.map((box) => Math.round(box!.width))).size).toBe(1);
  expect(new Set(boxes.slice(0, 3).map((box) => Math.round(box!.height))).size).toBe(1);
  for (const card of await cards(page).all()) {
    await expect(card.locator(".project-card-tags")).toContainText("#");
    await expect(card).toHaveCSS("border-radius", "20px");
  }
});

test("project detail pages carry the PDF chapters, images, and takeaways", async ({ page }) => {
  await page.goto("/work/snode");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Snode");
  await expect(
    page.getByRole("heading", { level: 2, name: "회사의 성장이 정체되고 있는 원인은 뭘까?" }),
  ).toBeVisible();
  expect(await page.locator(".work-media img").count()).toBeGreaterThan(3);
  await expect(page.getByRole("heading", { level: 2, name: "Takeaways" })).toBeVisible();
  await expect(page.locator(".work-outcome")).toContainText("1,300만원");
});

test("Work cards show their text at rest and offer the island view", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work");
  const second = cards(page).nth(1);
  await expect(second.getByRole("heading", { level: 2 })).toHaveText("Moum");
  await expect(second.locator(".project-card-line")).toBeVisible();
  await expect(second.locator(".project-card-meta")).toContainText("2022.10–2023.01");
  await expect(second.locator(".project-card-image img")).toBeVisible();
  await expect(second.getByRole("link", { name: "Moum 섬에서 보기" })).toHaveAttribute(
    "href",
    "/?view=moum",
  );
});

test("the Work list is in the island's order and does not move on its own", async ({ page }) => {
  await page.goto("/work");
  await expect(cards(page).getByRole("heading", { level: 2 })).toHaveText(islandOrder);

  const position = () => cards(page).first().evaluate((card) => card.getBoundingClientRect().x);
  await expect(page.locator(".work-index-head")).toHaveCSS("opacity", "1");
  const before = await position();
  await page.waitForTimeout(800);
  expect(await position()).toBe(before);
  await expect(page.locator(".project-runway-track")).toHaveCount(0);
});

test("the slide deck turns with its arrows, its dots and the arrow keys", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/matching-admin");
  const deck = page.locator(".work-deck");
  await deck.scrollIntoViewIfNeeded();
  const previous = deck.getByRole("button", { name: "이전 장" });
  const next = deck.getByRole("button", { name: "다음 장" });
  await expect(currentSlide(page)).toHaveText("1");
  await expect(previous).toBeDisabled();

  await next.click();
  await expect(currentSlide(page)).toHaveText("2");
  await expect(deck.locator(".work-deck-slide.is-current")).toHaveAttribute("aria-label", /^2 \//);

  const track = deck.getByRole("group", { name: "장표" });
  await track.focus();
  await page.keyboard.press("ArrowRight");
  await expect(currentSlide(page)).toHaveText("3");
  await page.keyboard.press("ArrowLeft");
  await expect(currentSlide(page)).toHaveText("2");

  const dots = deck.getByRole("navigation", { name: "장 고르기" }).getByRole("button");
  await dots.last().click();
  await expect(dots.last()).toHaveAttribute("aria-current", "true");
  await expect(next).toBeDisabled();
  await expect(page).toHaveURL(/\/work\/matching-admin$/);
});

test("the table of contents jumps to a section and marks the one being read", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/snode");
  const toc = page.getByRole("navigation", { name: "목차" });
  await expect(toc.getByRole("link").first()).toHaveAttribute("aria-current", "true");

  await toc.getByRole("link", { name: "OUTCOME" }).click();
  await expect(page).toHaveURL(/\/work\/snode#outcome$/);
  await expect(page.locator("#outcome")).toBeInViewport();
  await expect(toc.getByRole("link", { name: "OUTCOME" })).toHaveAttribute("aria-current", "true");
  // The heading lands under the fixed bar, not behind it.
  const top = await page.locator("#outcome h2").evaluate((heading) => heading.getBoundingClientRect().top);
  expect(top).toBeGreaterThan(64);
  await expect(toc).toBeInViewport();
});

test("a keyboard reaches the bar, the deck, the contents and the neighbouring project", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/coffeeting");
  const visited: string[] = [];
  const wanted = ["site-wordmark", "work-deck-arrow", "work-deck-track", "work-toc", "work-navigation-link"];
  for (let presses = 0; presses < 80 && wanted.some((name) => !visited.includes(name)); presses += 1) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate((names) => {
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      return {
        name: names.find((item) => element.closest(`.${item}`)) ?? "",
        ring: style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) >= 2,
      };
    }, wanted);
    if (focus.name) {
      expect(focus.ring, `${focus.name} shows its focus`).toBe(true);
      visited.push(focus.name);
    }
  }
  expect(wanted.filter((name) => !visited.includes(name))).toEqual([]);

  await page.getByRole("link", { name: "이전 프로젝트 Snode" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/work\/snode$/);
});

test("a project page shows its picture first and offers the island view", async ({ page }) => {
  await page.goto("/work/matching-admin");
  const hero = page.locator(".work-hero-media img");
  await expect(hero).toBeInViewport();
  await expect(hero).not.toHaveAttribute("loading", "lazy");
  await expect(page.locator('link[rel="preload"][as="image"]')).not.toHaveCount(0);
  for (const image of await page.locator(".work-story img, .work-deck img, .work-navigation img").all()) {
    await expect(image).toHaveAttribute("loading", "lazy");
  }
  await expect(page.locator(".work-hero").getByRole("link", { name: "섬에서 보기" })).toHaveAttribute(
    "href",
    "/?view=matching-admin",
  );
});

test("detail and career heroes share the entrance and respect reduced motion", async ({ page }) => {
  await page.goto("/work/touchpoint");
  await expect(page.locator(".work-hero")).toHaveCSS("animation-name", "page-rise");
  await page.goto("/career");
  await expect(page.locator(".career-hero")).toHaveCSS("animation-name", "page-rise");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator(".career-hero")).toHaveCSS("animation-duration", "0s");
  await page.goto("/work/touchpoint");
  await expect(page.locator(".work-hero")).toHaveCSS("animation-duration", "0s");
  await page.goto("/work");
  await expect(page.locator(".work-index-head")).toHaveCSS("animation-duration", "0s");
});

test("Touchpoint system diagram opens full screen, pans by drag, and closes with Escape", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/work/touchpoint");
  const chapter = page.locator("#system");
  await chapter.scrollIntoViewIfNeeded();
  await expect(chapter.locator(".work-label")).toContainText("시스템 구조");
  const trigger = page.getByRole("button", { name: "시스템 구조 다이어그램 크게 보기" });
  await expect(trigger.getByRole("img")).toBeVisible();

  await trigger.click();
  const dialog = page.locator("dialog.work-system-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "닫기" })).toBeVisible();

  const translateX = () =>
    page.locator(".work-system-canvas").evaluate((element) => {
      const match = /translate\((-?[\d.]+)px/.exec((element as HTMLElement).style.transform);
      return match ? Number(match[1]) : Number.NaN;
    });
  const before = await translateX();
  expect(Number.isNaN(before)).toBe(false);

  const stage = (await page.locator(".work-system-stage").boundingBox())!;
  const x = stage.x + stage.width / 2;
  const y = stage.y + stage.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y, { steps: 8 });
  await page.mouse.up();
  expect(await translateX()).toBeGreaterThan(before + 100);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("Touchpoint detail keeps the diagram inside the viewport on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/work/touchpoint");
  await page.locator("#system").scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "시스템 구조 다이어그램 크게 보기" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
  ).toBe(false);
});
