import type { Locator, Page } from "@playwright/test";
import { expect, mockReleases, test as base } from "./screen";

const articleId = "00000000-0000-4000-b000-000000000003";
const rest = (table: string) => `**/rest/v1/checkin_${table}*`;
const failed = { status: 400, json: { message: "테스트 요청 실패" } };

async function login(page: Page, path: string, name = "민지") {
  await page.goto(path);
  await page.getByRole("button", { name, exact: true }).click();
}

// 종이 부품인지 계산된 스타일로 본다: 카드 종이 바탕(투명하지 않음)·반경·그림자 없음
async function surface(locator: Locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      radius: style.borderTopLeftRadius,
      shadow: style.boxShadow,
      borderWidth: style.borderTopWidth,
    };
  });
}

// 화면이 바뀌는 순간(App 로딩 → VotePage 로딩 등)에는 읽은 노드가 이미 떨어져 있어 계산된 스타일이 빈 문자열로 온다.
// 한 번 읽고 끝내지 않고 값이 안정될 때까지 다시 읽되, 기대 값(반경·그림자·바탕)은 그대로 맞춘다
async function expectSurface(
  locator: Locator,
  expected: Record<string, string>,
  { opaque = false }: { opaque?: boolean } = {},
) {
  await expect
    .poll(async () => {
      try {
        const { background, ...rest } = await surface(locator);
        return opaque
          ? { ...rest, opaque: background !== "" && background !== TRANSPARENT }
          : rest;
      } catch {
        return null;
      }
    })
    .toMatchObject(opaque ? { ...expected, opaque: true } : expected);
}

// `EmptyState`는 반경 16px(paper-card) 카드 종이 칸, `PaperNotice`는 반경 12px(paper-field) 선 있는 칸
const EMPTY_STATE = { radius: "16px", shadow: "none" };
const NOTICE = { radius: "12px", shadow: "none", borderWidth: "1px" };
const TRANSPARENT = "rgba(0, 0, 0, 0)";

async function holdRequests(page: Page, url: string | RegExp, ms = 3000) {
  await page.route(url, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.fallback();
  });
}

// 오류를 일부러 내는 화면이라 `checkScreen`의 콘솔 오류 검사는 쓰지 않는다. 가로 스크롤만 직접 본다
const test = base.extend<{
  checkScreen: (name: string, fullPage?: boolean) => Promise<void>;
}>({
  checkScreen: async ({ page }, run, info) => {
    await run(async (name, fullPage = true) => {
      const path = info.outputPath(name + ".png");
      await page.screenshot({ path, animations: "disabled", fullPage });
      await info.attach(name, { path, contentType: "image/png" });
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow, "가로 스크롤").toBe(false);
    });
  },
});

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
});

test("F34 /articles/:id 오류가 EmptyState로 보인다", async ({
  page,
  checkScreen,
}) => {
  await page.route(rest("retrospectives"), (route) => route.fulfill(failed));
  await login(page, `/articles/${articleId}`);
  const alert = page
    .getByRole("alert")
    .filter({ hasText: "글 목록을 불러오지 못했어요." });
  await expect(alert).toBeVisible();
  await expectSurface(alert, EMPTY_STATE, { opaque: true });
  await checkScreen("01-article-error");
});

test("F34 /articles/:id 불러오는 중이 EmptyState로 보인다", async ({
  page,
  checkScreen,
}) => {
  await holdRequests(page, rest("retrospectives"));
  await login(page, `/articles/${articleId}`);
  const status = page
    .getByRole("status")
    .filter({ hasText: "불러오는 중이에요" });
  await expect(status).toBeVisible();
  await expectSurface(status, EMPTY_STATE, { opaque: true });
  await checkScreen("01-article-loading");
});

test("F34 /vote 일정 조회 오류와 불러오는 중이 EmptyState로 보인다", async ({
  page,
  checkScreen,
}) => {
  const open = /\/rest\/v1\/checkin_vote_polls\?.*status=eq\.open/;
  await holdRequests(page, open);
  await login(page, "/vote");
  const loading = page
    .getByRole("status")
    .filter({ hasText: "불러오는 중이에요" });
  await expect(loading).toBeVisible();
  await expectSurface(loading, EMPTY_STATE);
  await checkScreen("01-vote-loading");

  await page.unroute(open);
  await page.route(open, (route) => route.fulfill(failed));
  await page.reload();
  const alert = page
    .getByRole("alert")
    .filter({ hasText: "일정을 불러오지 못했어요." });
  await expect(alert).toBeVisible();
  await expectSurface(alert, EMPTY_STATE, { opaque: true });
  await checkScreen("02-vote-error");
});

test("F34 VotePage 데이터 불러오는 중·오류가 EmptyState로 보인다", async ({
  page,
  checkScreen,
}) => {
  const responses = rest("vote_responses");
  await holdRequests(page, responses);
  await login(page, "/vote");
  const loading = page
    .getByRole("status")
    .filter({ hasText: "불러오는 중이에요" });
  await expect(loading).toBeVisible();
  await expectSurface(loading, EMPTY_STATE);
  await checkScreen("01-votepage-loading");

  await page.unroute(responses);
  await page.route(responses, (route) => route.fulfill(failed));
  await page.reload();
  const alert = page
    .getByRole("alert")
    .filter({ hasText: "데이터를 불러오지 못했어요. 새로고침해주세요." });
  await expect(alert).toBeVisible();
  await expectSurface(alert, EMPTY_STATE, { opaque: true });
  await checkScreen("02-votepage-error");
});

test("F34 로그인 확인 중 화면이 EmptyState로 보인다", async ({
  page,
  checkScreen,
}) => {
  await login(page, "/");
  await expect(page.getByRole("button", { name: "다음 달" })).toBeVisible();
  // 저장된 세션을 되살리며 화이트리스트를 확인하는 동안 보인다
  await holdRequests(page, rest("allowed_members"));
  await page.reload();
  const status = page.getByRole("status").filter({ hasText: "불러오는 중" });
  await expect(status).toBeVisible();
  await expectSurface(status, EMPTY_STATE);
  await checkScreen("01-auth-loading");
});

test("F34 상단 오류 토스트가 종이 안내(PaperNotice) 모양이다", async ({
  page,
  checkScreen,
}) => {
  await mockReleases(page);
  await page.route("**/auth/v1/logout?*", (route) => route.fulfill(failed));
  await login(page, "/updates");
  const mobileMenu = page.getByRole("button", { name: "메뉴 열기" });
  await expect(
    mobileMenu
      .or(page.getByRole("button", { name: "계정 메뉴" }))
      .filter({ visible: true }),
  ).toBeVisible();
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  else await page.getByRole("button", { name: "계정 메뉴" }).click();
  await page.getByRole("button", { name: "로그아웃" }).click();
  const toast = page
    .getByRole("alert")
    .filter({ hasText: "로그아웃하지 못했어요. 다시 시도해 주세요." });
  await expect(toast).toBeVisible();
  await expectSurface(toast, NOTICE, { opaque: true });
  await checkScreen("01-toast", false);
});

test("F34 조회 경고 배너가 종이 안내(PaperNotice) 모양이다", async ({
  page,
  checkScreen,
}) => {
  await page.route(rest("announcements"), (route) => route.fulfill(failed));
  await login(page, "/");
  const warning = page
    .getByRole("alert")
    .filter({ hasText: "공지를 불러오지 못했어요." });
  await expect(warning).toBeVisible();
  await expectSurface(warning, NOTICE, { opaque: true });
  await checkScreen("01-warning");
});
