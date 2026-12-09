import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

// 시드: 11월 모임(14일 고정)은 지났고, 12월 투표가 열려 있다. 오늘은 12월 2일이다. (#190)
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
});

const signIn = (page: Page, name: "서연" | "관리자") =>
  page.getByRole("button", { name, exact: true }).click();

// 시드의 투표 대신 이 테스트가 정한 일정 목록을 기록 화면에 준다
async function stubPolls(page: Page, confirmed: object[], pending: object[]) {
  await page.route(/\/rest\/v1\/checkin_vote_polls\?/, async (route) => {
    const url = route.request().url();
    if (route.request().method() !== "GET") return route.fallback();
    if (url.includes("status=eq.confirmed"))
      return route.fulfill({ json: confirmed });
    if (url.includes("status=in.")) return route.fulfill({ json: pending });
    return route.fallback();
  });
}

const december = {
  year: 2026,
  month: 12,
  status: "confirmed",
  type: "online",
  location: null,
  confirmed_date: "2026-12-12",
  confirmed_time: "21:00",
};

test("F13 날짜가 정해지기 전에는 11월을 열고, 12월 화면에서 투표로 가고 글을 미리 쓸 수 있다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  await signIn(page, "서연");
  await expect(
    page.getByRole("heading", { name: "10월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "+ 글 추가" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /\+ 내 회고 올리기/ }),
  ).toHaveCount(0);
  await expect(page.getByText("날짜를 정하는 중이에요")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "이번 달로" })).toHaveCount(0);
  await checkScreen("11월 모임 뒤");

  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(page).toHaveURL("/2026/12");
  await expect(
    page.getByRole("heading", { name: "11월을 돌아보는 날" }),
  ).toBeVisible();
  const banner = page.getByTestId("month-banner");
  await expect(banner.getByText("날짜를 정하는 중이에요")).toBeVisible();
  await expect(banner.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /\+ 내 회고 올리기/ }),
  ).toBeVisible();
  await expect(page.getByText(/^D-\d+$/)).toHaveCount(0);
  await expect(page.getByText("아직 일정이 없어요")).toHaveCount(0);
  await checkScreen("날짜를 정하는 중");

  await banner.getByRole("link", { name: "투표하러 가기" }).click();
  await expect(page).toHaveURL("/vote");
  await expect(
    page.getByRole("heading", { name: "12월 모임 날을 고르고 있어요" }),
  ).toBeVisible();
});

test("F13 투표가 없으면 멤버에게는 아직 일정이 없어요가 보인다", async ({
  page,
  checkScreen,
}) => {
  await stubPolls(page, [], []);
  await page.goto("/2026/12");
  await signIn(page, "서연");
  const banner = page.getByTestId("month-banner");
  await expect(banner.getByText("날짜를 정하는 중이에요")).toBeVisible();
  await expect(banner.getByText("아직 일정이 없어요")).toBeVisible();
  await expect(
    banner.getByRole("link", { name: /투표하러 가기|투표 만들기/ }),
  ).toHaveCount(0);
  await expect(banner.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await checkScreen("일정 없음 멤버");
});

test("F13 투표가 없으면 관리자에게는 투표 만들기가 보인다", async ({
  page,
  checkScreen,
}) => {
  await stubPolls(page, [], []);
  await page.goto("/2026/12");
  await signIn(page, "관리자");
  const banner = page.getByTestId("month-banner");
  await expect(banner.getByText("날짜를 정하는 중이에요")).toBeVisible();
  await expect(banner.getByText("아직 일정이 없어요")).toHaveCount(0);
  await expect(banner.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await checkScreen("일정 없음 관리자");
  await banner.getByRole("link", { name: "투표 만들기" }).click();
  await expect(page).toHaveURL("/vote");
});

test("F13 12월 날짜가 확정되면 /가 12월을 열고 D-day를 보여 준다", async ({
  page,
  checkScreen,
}) => {
  await stubPolls(page, [december], []);
  await page.goto("/");
  await signIn(page, "서연");
  await expect(
    page.getByRole("heading", { name: "11월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(page.getByText("D-10", { exact: true })).toBeVisible();
  await expect(page.getByText("날짜를 정하는 중이에요")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await expect(page.getByRole("button", { name: "이번 달로" })).toHaveCount(0);
  await checkScreen("12월 확정");
});
