import type { YearReviewData } from "../src/lib/year-review";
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
