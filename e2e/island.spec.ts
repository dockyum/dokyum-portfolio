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
  await expect(island(page)).toHaveAttribute("data-first-frame-ms", /^\d+$/);
  await expect(page.getByRole("progressbar", { name: "섬을 불러오는 중" })).toBeHidden();
  // The first frame waits for no file; the textures, the site screens and the sign's font follow it.
  await expect(island(page)).toHaveAttribute("data-assets", "done", { timeout: 30_000 });
  expect(
    await page.evaluate(() => {
      const stats = (window as unknown as { __stats: { screens: number; screensWithImage: number } }).__stats;

      return stats.screens > 0 && stats.screensWithImage === stats.screens;
    }),
  ).toBe(true);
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
  // The panel shows the card's scaled-down copy, with its size known before the file arrives.
  const thumb = panel.locator(".thumb img");
  await expect(thumb).toHaveAttribute("src", "/island/screens/snode.webp");
  await expect(thumb).toHaveAttribute("width", "636");
  await expect(thumb).toHaveAttribute("height", "768");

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
  await expect(page.getByRole("tab")).toHaveCount(10);
  expect(errors).toEqual([]);
});

const engineGlobals = () =>
  ["__gfx", "__bench", "__stats", "__dbg"].filter((key) => key in window);

test("leaving while the world is still being built stops it for good", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Start on another page: going back to it later needs neither the network nor the dev server's compiler.
  await page.goto("/career");
  await expect(page.locator(".career-hero")).toBeVisible();
  // The build runs in stages. A slowed CPU keeps it in them for seconds, so going back lands between two stages.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.getByRole("link", { name: "Dokyum Kim 홈" }).click();
  await expect(island(page)).toHaveAttribute("data-stage", /.+/, { timeout: 60_000 });
  // Keep every mark the build writes on its root, on the page and after the root has left it: a build that was not
  // stopped would go on writing its stages to the detached element.
  await page.evaluate(() => {
    const main = document.querySelector<HTMLElement>("main.island")!;
    const marks: string[] = [];
    const note = () => {
      const mark = main.dataset.ready ? "ready" : main.dataset.stage;

      if (mark && mark !== marks.at(-1)) marks.push(mark);
    };

    note();
    new MutationObserver(note).observe(main, { attributes: true, attributeFilter: ["data-stage", "data-ready"] });
    (window as unknown as { __marks: string[] }).__marks = marks;
  });

  await page.goBack();
  await expect(page).toHaveURL(/\/career$/);
  await expect(island(page)).toHaveCount(0);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });

  const marks = () => page.evaluate(() => [...(window as unknown as { __marks: string[] }).__marks]);
  const left = await marks();
  expect(left.length).toBeGreaterThan(0);
  expect(left).not.toContain("frame");
  expect(left).not.toContain("ready");
  // Give a build that had not stopped time to go on.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1500)));
  expect(await marks()).toEqual(left);
  expect(await page.evaluate(engineGlobals)).toEqual([]);
  expect(errors).toEqual([]);
});

test("the first frame does not wait for the textures, and leaving while they load raises no error", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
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
  await openIsland(page);
  await expect(island(page)).toHaveAttribute("data-assets", "loading");
  expect(textures.length).toBeGreaterThan(0);

  await page.locator(".island .bar").getByRole("link", { name: "CAREER" }).click();
  await expect(page).toHaveURL(/\/career$/);
  await expect(island(page)).toHaveCount(0);

  release();
  await Promise.all(textures);
  // Give the loaded images time to reach the engine that is gone.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1000)));
  expect(await page.evaluate(engineGlobals)).toEqual([]);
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
