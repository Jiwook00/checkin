import { checkoutFixture } from "../src/dev/checkout-story-fixtures";
import { expect, test } from "./screen";

const checkoutPath = "/checkout/2026";
const yearReviewRequest = (url: URL) =>
  url.pathname.endsWith("/checkin_year_review_people") &&
  url.searchParams.get("select") === "data";
const title = "2026 체크아웃";
const yearReview = checkoutFixture("no-photo").person;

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
    expect(
      new URL(route.request().url()).searchParams.get("member_id"),
    ).toMatch(/^eq\./);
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
  await expect(page).toHaveURL(/\/checkout\/2026#c=1$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  expect(reads).toBeGreaterThan(0);
});

for (const status of ["empty", "missing-table", "error", "ready"]) {
  test(`V103 로그인한 내 체크아웃 조회 · ${status}`, async ({ page }) => {
    const { promise: release, resolve } = Promise.withResolvers<void>();
    await page.route(yearReviewRequest, async (route) => {
      const params = new URL(route.request().url()).searchParams;
      expect(params.get("year")).toBe("eq.2026");
      expect(params.get("member_id")).toBe(
        "eq.00000000-0000-4000-a000-000000000002",
      );
      await release;
      if (status === "empty") return route.continue();
      if (status === "ready")
        return route.fulfill({ json: [{ data: yearReview }] });
      await route.fulfill({
        status: status === "missing-table" ? 404 : 500,
        json: { code: status === "missing-table" ? "PGRST205" : "XX000" },
      });
    });

    await page.goto(checkoutPath);
    await page.getByRole("button", { name: "민지", exact: true }).click();
    await expect(page.getByText("체크아웃을 불러오는 중이에요")).toBeVisible();
    resolve();
    if (status === "ready") {
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
      await expect(
        page.getByText(
          status === "error"
            ? "체크아웃을 불러오지 못했어요"
            : "아직 체크아웃을 준비하고 있어요",
        ),
      ).toBeVisible();
    }
  });
}
