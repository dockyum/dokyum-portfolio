import { expect, test, type Page } from "@playwright/test";

// A fixed view and hour draw one frame instead of the opening flight, and q=low skips the post-processing
// passes: the software renderer these tests run on stays quick.
const STILL = "hour=10&q=low";

const projectRoutes = [
  ["Snode", "/work/snode"],
  ["Coffeeting", "/work/coffeeting"],
  ["Matching Admin", "/work/matching-admin"],
  ["Moum", "/work/moum"],
  ["Butlerlee", "/work/butlerlee"],
  ["Touchpoint", "/work/touchpoint"],
] as const;

const island = (page: Page) => page.locator("main.island");

async function openIsland(page: Page, query = `view=overview&${STILL}`) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/?${query}`);
  await expect(island(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
}

async function ask(page: Page, question: string) {
  const input = page.getByRole("textbox", { name: "프로젝트에 대해 물어보세요" });
  await input.fill(question);
  await input.press("Enter");
}

test.describe.configure({ timeout: 120_000 });

test("the landing is the island, with its own bar in place of the site header and footer", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  await openIsland(page);

  await expect(page).toHaveTitle("dokyum kim — Product Portfolio");
  await expect(island(page)).toHaveAttribute("data-calls", /^\d+$/);
  await expect(island(page)).toHaveAttribute("data-tris", /^\d+$/);
  await expect(island(page)).toHaveAttribute("data-quality", "low");
  await expect(island(page)).not.toHaveAttribute("data-error");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "운영 병목을 제품으로 바꿔 비용·매출을 숫자로 증명하는 0→1 PM",
  );
  await expect(page.locator(".site-header")).toHaveCount(0);
  await expect(page.locator(".site-footer")).toHaveCount(0);
  expect(requests.filter((url) => /googleapis|gstatic|jsdelivr/.test(url))).toEqual([]);

  const index = page.getByRole("navigation", { name: "프로젝트 목록" });
  for (const [name, route] of projectRoutes) {
    await expect(index.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute(
      "href",
      route,
    );
  }

  const bar = page.locator(".island .bar");
  await expect(bar.getByRole("link", { name: "CAREER" })).toHaveAttribute("href", "/career");
  await bar.getByRole("link", { name: "WORK" }).click();
  await expect(page).toHaveURL(/\/work$/);
  await expect(page.locator(".project-runway")).toBeVisible();
  await expect(page.locator(".site-header")).toBeVisible();
});

test("a tab opens the project panel and 더보기 opens its story sheet", async ({ page }) => {
  await openIsland(page);

  await page.getByRole("tab", { name: "Snode" }).click();
  const panel = page.locator("#panel.open");
  await expect(panel.getByRole("heading", { level: 2, name: "Snode" })).toBeVisible();
  await expect(panel).toContainText("1,300만원");
  await expect(panel.locator(".thumb img")).toHaveAttribute("src", "/assets/projects/snode/card.jpg");

  const more = panel.getByRole("button", { name: "더보기" });
  await more.click();
  const sheet = page.locator("dialog#story");
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("data-ready", "snode");
  await expect(sheet.getByRole("link", { name: "전체 페이지로 보기" })).toHaveAttribute(
    "href",
    "/work/snode",
  );

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(more).toBeFocused();
  await expect(panel).toBeVisible();
});

test("a shared link opens the sheet, and Touchpoint sends its diagram to the project page", async ({
  page,
}) => {
  await openIsland(page, `view=touchpoint&story=1&${STILL}`);

  const sheet = page.locator("dialog#story");
  await expect(sheet).toHaveAttribute("data-ready", "touchpoint");
  await expect(sheet.getByRole("link", { name: "하네스 구조도는 사이트에서 보기" })).toHaveAttribute(
    "href",
    "/work/touchpoint#system",
  );
  await sheet.getByRole("link", { name: "전체 페이지로 보기" }).click();
  await expect(page).toHaveURL(/\/work\/touchpoint$/);
  await expect(page.locator("main.work-page")).toBeVisible();
});

test("a question is answered by /api/ask and the island opens the project it cites", async ({
  page,
}) => {
  const answer =
    "수기 매칭과 일정 안내를 판단 업무와 반복 업무로 나누고, 매칭 처리 시간을 35분에서 4.15분으로 줄였습니다.";
  const bodies: unknown[] = [];
  await page.route("**/api/ask", async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { answer, grounded: true, slugs: ["matching-admin"] } });
  });
  await openIsland(page);

  await ask(page, "매칭 어드민에서 무엇을 줄였나요?");

  const card = page.locator("#answer");
  await expect(card.locator(".at")).toHaveText(answer);
  await expect(card.locator(".aq")).toHaveText("매칭 어드민에서 무엇을 줄였나요?");
  await expect(card).not.toContainText("시안");
  await expect(card.getByRole("button", { name: "Matching Admin 현장 보기" })).toBeVisible();
  await expect(
    page.locator("#panel.open").getByRole("heading", { level: 2, name: "Matching Admin" }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Matching Admin" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await ask(page, "그 다음에는요?");
  await expect.poll(() => bodies.length).toBe(2);
  expect(bodies).toEqual([
    { question: "매칭 어드민에서 무엇을 줄였나요?", history: [] },
    {
      question: "그 다음에는요?",
      history: [{ question: "매칭 어드민에서 무엇을 줄였나요?", answer }],
    },
  ]);
});

test("a refused question shows the reason and leaves the island where it was", async ({ page }) => {
  let status = 429;
  await page.route("**/api/ask", (route) =>
    status === 429
      ? route.fulfill({
          status,
          json: { error: "질문이 너무 많아요. 잠시 후 다시 물어봐 주세요." },
        })
      : route.fulfill({ status, body: "Bad Gateway" }),
  );
  await openIsland(page);

  await ask(page, "연락처가 뭔가요?");
  const card = page.locator("#answer");
  await expect(card).toHaveClass(/\bmiss\b/);
  await expect(card.locator(".at")).toHaveText("질문이 너무 많아요. 잠시 후 다시 물어봐 주세요.");
  await expect(page.locator("#panel.open")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "프로젝트에 대해 물어보세요" })).toHaveValue(
    "연락처가 뭔가요?",
  );

  status = 502;
  await page.getByRole("button", { name: "질문 보내기" }).click();
  await expect(card.locator(".at")).toHaveText("지금은 답할 수 없어요. 잠시 후 다시 시도해 주세요.");
});

test("without WebGL the landing shows the project list and a way to the Work page", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");

  const fallback = page.locator("main.island .fb");
  await expect(fallback).toBeVisible();
  await expect(fallback.getByRole("heading", { level: 1 })).toBeVisible();
  for (const [name, route] of projectRoutes) {
    const link = fallback.getByRole("link", { name: new RegExp(`^${name}`) });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", route);
  }
  const work = fallback.locator("a.fb-work");
  await expect(work).toHaveText("WORK");
  await expect(work).toBeInViewport();
  expect((await work.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await expect(page.locator("main.island canvas")).toHaveCount(0);
  await expect(page.locator("#ask")).toHaveCount(0);

  await work.click();
  await expect(page).toHaveURL(/\/work$/);
});

test("leaving the island and coming back starts it again without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openIsland(page);

  await page.locator(".island .bar").getByRole("link", { name: "CAREER" }).click();
  await expect(page).toHaveURL(/\/career$/);
  await expect(page.locator(".career-hero")).toBeVisible();
  await expect(island(page)).toHaveCount(0);

  await page.goBack();
  await expect(island(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect(page.getByRole("tab")).toHaveCount(7);
  expect(errors).toEqual([]);
});

test("leaving before the island is ready stops it for good", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // The first frame waits for the textures, so holding them keeps the island short of ready.
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const textures: Promise<unknown>[] = [];
  await page.route("**/island/tex/*.jpg", async (route) => {
    textures.push(route.request().response());
    await held;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/?view=overview&${STILL}`);
  await page.waitForFunction(() => "__gfx" in window, undefined, { timeout: 60_000 });
  expect(textures.length).toBeGreaterThan(0);

  await page.locator(".island .bar").getByRole("link", { name: "CAREER" }).click();
  await expect(page).toHaveURL(/\/career$/);
  await expect(island(page)).toHaveCount(0);

  release();
  await Promise.all(textures);
  // Give the loaded images time to reach the engine's pending first frame.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1000)));
  expect(
    await page.evaluate(() => ["__gfx", "__bench", "__stats", "__dbg"].filter((key) => key in window)),
  ).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe("on a 400px phone", () => {
  test.use({ viewport: { width: 400, height: 860 }, hasTouch: true, isMobile: true });

  // Every control that is on screen, as [left, top, right, bottom].
  function controlRects(page: Page) {
    return page.evaluate(() => {
      const selectors = {
        logo: ".island .logo",
        tabs: "#tabs",
        work: '.sitelinks a[href="/work"]',
        career: '.sitelinks a[href="/career"]',
        time: "#time",
        zoom: ".island .ctl",
        previous: "#prev",
        next: "#next",
        ask: "#ask",
        panel: "#panel.open",
      };
      const rects: Record<string, number[]> = {};
      for (const [name, selector] of Object.entries(selectors)) {
        const element = document.querySelector(selector);
        if (!element || element.getClientRects().length === 0) continue;
        const { left, top, right, bottom } = element.getBoundingClientRect();
        rects[name] = [left, top, right, bottom];
      }
      return { rects, width: window.innerWidth, height: window.innerHeight };
    });
  }

  function expectTidy({ rects, width, height }: Awaited<ReturnType<typeof controlRects>>) {
    const names = Object.keys(rects);
    for (const [index, name] of names.entries()) {
      const [left, top, right, bottom] = rects[name];
      expect(left, `${name} left`).toBeGreaterThanOrEqual(0);
      expect(top, `${name} top`).toBeGreaterThanOrEqual(0);
      expect(right, `${name} right`).toBeLessThanOrEqual(width);
      expect(bottom, `${name} bottom`).toBeLessThanOrEqual(height);
      for (const other of names.slice(index + 1)) {
        const [otherLeft, otherTop, otherRight, otherBottom] = rects[other];
        const overlaps =
          left < otherRight && otherLeft < right && top < otherBottom && otherTop < bottom;
        expect(overlaps, `${name} overlaps ${other}`).toBe(false);
      }
    }
  }

  test("the bar, time control, arrows, question box and panel do not overlap or leave the screen", async ({
    page,
  }) => {
    await openIsland(page, "view=overview&hour=10");
    const overview = await controlRects(page);
    expect(Object.keys(overview.rects)).toEqual([
      "logo",
      "tabs",
      "work",
      "career",
      "time",
      "zoom",
      "previous",
      "next",
      "ask",
    ]);
    expectTidy(overview);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    ).toBe(false);

    await page.getByRole("button", { name: "다음 프로젝트" }).click();
    await expect(page.locator("#panel.open")).toBeVisible();
    const withPanel = await controlRects(page);
    expect(Object.keys(withPanel.rects)).toContain("panel");
    expect(Object.keys(withPanel.rects)).not.toContain("ask");
    expectTidy(withPanel);
  });
});
