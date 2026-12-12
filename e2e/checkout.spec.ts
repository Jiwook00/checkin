import type { YearReviewData } from "../src/lib/year-review";
import type { Page } from "@playwright/test";
import { INTRO_SEEN_KEY } from "../src/lib/checkout-intro";
import { expect, test } from "./screen";

const checkoutPath = "/checkout/2026";
const yearReviewRequest = "**/rest/v1/checkin_year_reviews?*";
const title = "2026, 우리가 쓴 열한 장";

const counts = [3, 2, 4, 1, 2, 3, 3, 5, 2, 4, 3];
const yearReview: YearReviewData = {
  year: 2026,
  people: ["도토리", "구름", "민트"],
  stats: {
    meetings: 11,
    posts: 32,
    members: 3,
    chars: 12345,
    comments: 12,
    reactions: 21,
    engagementSince: "2026-04",
    firstPoster: { who: [], count: 0 },
  },
  months: counts.map((posts, i) => ({ month: i + 1, posts })),
  timeline: [],
  shelves: [],
  questions: [],
  themes: [],
  awards: [],
  plans: [],
};

// F37 입장 화면을 이미 본 탭으로 연다 (#314). F36은 입장 화면 뒤의 페이지를 본다.
async function skipIntro(page: Page) {
  await page.addInitScript((key) => {
    sessionStorage.setItem(key, "1");
  }, INTRO_SEEN_KEY);
}

test("F36 비멤버는 데이터를 받지 않고 Google 로그인 뒤 체크아웃으로 돌아온다", async ({
  page,
  browser,
  baseURL,
}) => {
  const seedPage = await browser.newPage();
  let fragment: URLSearchParams;
  try {
    await seedPage.goto(baseURL!);
    const token = await seedPage.evaluate(async () => {
      const clientModule = "/src/lib/supabase.ts";
      const { supabase } = await import(clientModule);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: "minji@checkin.local",
        password: "checkin-local",
      });
      if (error || !data.session)
        throw new Error("시드 세션을 만들지 못했어요.");
      const session = data.session;
      return {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: String(session.expires_in),
        token_type: session.token_type,
      };
    });
    fragment = new URLSearchParams(token);
  } finally {
    await seedPage.close();
  }

  await skipIntro(page);
  let reads = 0;
  await page.route(yearReviewRequest, async (route) => {
    reads++;
    await route.fulfill({ json: [{ data: yearReview }] });
  });
  // 외부 Google 화면만 대체하고 브라우저가 앱의 루트 콜백을 연다.
  await page.route("**/auth/v1/authorize?**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<script>location.replace(${JSON.stringify(`${baseURL}/#${fragment}`)})</script>`,
    }),
  );

  await page.goto(checkoutPath);
  const google = page.getByRole("button", { name: "Google로 로그인" });
  await expect(google).toBeVisible();
  await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
  expect(reads).toBe(0);
  await google.click();
  await expect(page).toHaveURL(checkoutPath);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  expect(reads).toBeGreaterThan(0);
});

test("F36 데이터를 읽는 중과 아직 결산이 없는 상태를 안내한다", async ({
  page,
}) => {
  await skipIntro(page);
  const { promise: release, resolve } = Promise.withResolvers<void>();
  await page.route(yearReviewRequest, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("year")).toBe("eq.2026");
    await release;
    // 빈 로컬 테이블에서 실제로 읽어 데이터 경로와 권한을 확인한다.
    await route.continue();
  });

  await page.goto(checkoutPath);
  await page.getByRole("button", { name: "민지", exact: true }).click();
  try {
    await expect(page.getByRole("status")).toHaveText(
      "체크아웃을 불러오는 중이에요",
    );
  } finally {
    resolve();
  }
  await expect(page.getByText("아직 체크아웃을 준비하고 있어요")).toBeVisible();
});

test("F36 움직임 줄이기에서 숫자와 열한 달 막대가 바로 보이고 가로 스크롤이 없다", async ({
  page,
  checkScreen,
}, info) => {
  await skipIntro(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(yearReviewRequest, (route) =>
    route.fulfill({ json: [{ data: yearReview }] }),
  );
  await page.goto(checkoutPath);
  await page.getByRole("button", { name: "민지", exact: true }).click();

  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "올해 우리 모임은" }),
  ).toBeVisible();
  const totalChars = page.getByText("12,345", { exact: true });
  await expect(totalChars.filter({ visible: true }).first()).toBeVisible();
  await expect(
    page.getByText("33", { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  const chart = page.getByRole("figure", { name: "달마다 올라온 회고" });
  const bars = chart.getByRole("listitem");
  await expect(bars).toHaveCount(11);
  await expect(bars.nth(7)).toHaveAccessibleName("8월 5편");
  expect(
    await chart.evaluate(
      (element) => element.getAnimations({ subtree: true }).length,
    ),
  ).toBe(0);
  await checkScreen(`checkout-${info.project.name}`);

  if (info.project.name === "390px") {
    await page.setViewportSize({ width: 360, height: 800 });
    await checkScreen("checkout-360px");
  }

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(totalChars.first()).toHaveAttribute("aria-hidden", "true");
  await expect(totalChars.first()).toBeVisible();
});

// --- F37 입장 화면과 시작 연출 (#314) -------------------------------------------

const timeline = [
  {
    who: "도토리",
    cells: counts.map((_, i) => ({
      retroId: `d${i}`,
      title: `도토리의 ${i + 1}월`,
    })),
  },
  {
    who: "구름",
    cells: counts.map((_, i) => ({
      retroId: `g${i}`,
      title: `구름의 ${i + 1}월`,
    })),
  },
];

// 단계 타이머는 React가 다음 단계를 그린 뒤에 걸린다. 가짜 시계를 잘게 넘겨 그릴 틈을 준다.
async function advance(page: Page, ms: number) {
  for (let passed = 0; passed < ms; passed += 50) {
    await page.clock.runFor(Math.min(50, ms - passed));
    await page.waitForTimeout(5);
  }
}

async function openIntro(page: Page) {
  let reads = 0;
  await page.route(yearReviewRequest, async (route) => {
    reads++;
    await route.fulfill({ json: [{ data: { ...yearReview, timeline } }] });
  });
  await page.goto(checkoutPath);
  await page.getByRole("button", { name: "민지", exact: true }).click();
  const intro = page.getByRole("dialog", { name: "2026 체크아웃" });
  await expect(
    intro.getByRole("heading", { name: "2026년, 체크아웃할 시간이에요" }),
  ).toBeVisible();
  const start = intro.getByRole("button", { name: "체크아웃 하기" });
  await expect(start).toBeEnabled();
  return { intro, start, reads: () => reads };
}

test("F37 체크아웃 하기를 누르면 달력·숫자·도장을 지나 이미 그려진 결산 페이지가 나온다", async ({
  page,
  checkScreen,
}, info) => {
  await page.clock.install();
  const { intro, start, reads } = await openIntro(page);
  await checkScreen(`checkout-intro-0-${info.project.name}`, false);

  // 연출 시간은 가짜 시계로 넘긴다. 데이터는 입장 화면에서 이미 받았다.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await start.click();
  const skip = intro.getByRole("button", { name: "건너뛰기" });
  await expect(skip).toBeVisible();
  // 첫 장을 뜯은 뒤(130ms), 둘째 장 전(260ms)
  await advance(page, 200);
  await expect(intro.getByText("2월 · 「구름의 2월」")).toBeVisible();
  await checkScreen(`checkout-intro-1-calendar-${info.project.name}`, false);

  await advance(page, 2700);
  for (const value of ["32", "12,345", "33"]) {
    await expect(intro.getByText(value, { exact: true })).toBeVisible();
  }
  await checkScreen(`checkout-intro-2-numbers-${info.project.name}`, false);

  await advance(page, 500);
  await expect(intro.getByText("CHECKED OUT")).toBeVisible();
  await expect(intro.getByText("3명 · 11번의 체크인")).toBeVisible();
  await expect(intro.getByText("올해도 수고 많았어요")).toBeVisible();
  // 표지 뒤에 결산 페이지가 이미 그려져 있다.
  await expect(page.locator("h1", { hasText: title })).toBeAttached();
  await expect(
    page.locator("h2", { hasText: "올해 우리 모임은" }),
  ).toBeAttached();
  await checkScreen(`checkout-intro-3-stamp-${info.project.name}`, false);

  await advance(page, 2000);
  await expect(intro).toHaveCount(0);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "연출 다시 보기" }),
  ).toBeVisible();
  expect(reads()).toBe(1);
  await checkScreen(`checkout-intro-4-page-${info.project.name}`, false);

  // 같은 탭에서 다시 들어오면 입장 화면 없이 페이지가 나온다.
  await page.clock.resume();
  await page.reload();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "2026 체크아웃" })).toHaveCount(
    0,
  );
});

test("F37 연출 중 건너뛰기로 바로 페이지가 나오고, 연출 다시 보기로 입장 화면이 다시 열린다", async ({
  page,
}) => {
  const { intro, start } = await openIntro(page);
  await start.click();
  await intro.getByRole("button", { name: "건너뛰기" }).click();
  await expect(intro).toHaveCount(0, { timeout: 2000 });
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  await page.getByRole("button", { name: "연출 다시 보기" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "2026 체크아웃" })
      .getByRole("button", { name: "체크아웃 하기" }),
  ).toBeVisible();
});

test("F37 움직임 줄이기면 체크아웃 하기를 누르는 즉시 페이지가 나오고 가로 스크롤이 없다", async ({
  page,
  checkScreen,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { intro, start } = await openIntro(page);
  if (info.project.name === "390px") {
    await page.setViewportSize({ width: 360, height: 640 });
    await checkScreen("checkout-intro-360px", false);
    await expect(start).toBeInViewport();
  }
  await start.click();
  await expect(intro).toHaveCount(0);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "연출 다시 보기" }),
  ).toBeVisible();
});

test("F37 결산이 없으면 입장 화면 없이 안내를 보여 준다", async ({ page }) => {
  await page.route(yearReviewRequest, (route) => route.fulfill({ json: [] }));
  await page.goto(checkoutPath);
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(page.getByText("아직 체크아웃을 준비하고 있어요")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "2026 체크아웃" })).toHaveCount(
    0,
  );
});
