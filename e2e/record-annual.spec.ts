import { expect, test } from "./screen";
import type { Page } from "@playwright/test";
import type { Retrospective } from "../src/types";

function stubConfirmedMeeting(page: Page, date: string) {
  const [year, month] = date.split("-").map(Number);
  return page.route(/\/rest\/v1\/checkin_vote_polls\?/, (route) => {
    const url = route.request().url();
    if (url.includes("status=in.")) return route.fulfill({ json: [] });
    if (!url.includes("status=eq.confirmed")) return route.fallback();
    return route.fulfill({
      json: [
        {
          year,
          month,
          status: "confirmed",
          type: "online",
          location: null,
          confirmed_date: date,
          confirmed_time: "21:00",
        },
      ],
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-31T12:00:00+09:00"));
});

// F14의 글 목록 가로채기는 route.fetch로 실제 응답을 기다린다. 테스트가 끝날 때 아직 기다리는 요청이 있으면
// "route.fetch: Test ended" 오류가 다음 테스트(F15)의 실패로 잡혔다. 끝날 때 남은 가로채기를 조용히 걷는다
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("F14 1년 회고 표시는 모임 달에 있고 그 달에서 기존 글을 볼 수 있다", async ({
  page,
  checkScreen,
}) => {
  const title = "2023년 회고: 함께 돌아본 한 해";
  await stubConfirmedMeeting(page, "2026-12-12");
  await page.route(/\/rest\/v1\/checkin_retrospectives\?/, async (route) => {
    const response = await route.fetch();
    const articles: Retrospective[] = await response.json();
    const article = {
      ...articles[0]!,
      id: "00000000-0000-4000-b000-000000000191",
      title,
      session: "2023-12",
      created_at: "2024-01-03T12:00:00Z",
      content_type: "written",
      source_url: null,
      preview: "한 해 동안 기록하고 함께 읽었던 글들을 돌아봤어요.",
    };
    await route.fulfill({ response, json: [...articles, article] });
  });
  await page.goto("/2024");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByText("2024 결산 · 준비 중")).toBeVisible();
  const january = page.locator('[data-month="2024-01"]');
  await expect(january.getByText("1년 회고", { exact: true })).toBeVisible();
  await expect(page.getByText("1년 회고", { exact: true })).toHaveCount(1);
  await checkScreen("2024-01 연도 표시", false);

  await january.getByRole("button", { name: /1월 모임/ }).click();
  const popover = page.getByRole("dialog", { name: "1월 모임 글 목록" });
  if (await popover.isVisible()) {
    await popover.getByRole("button", { name: "1월 화면으로 →" }).click();
  }
  await expect(page).toHaveURL("/2024/01");
  await expect(
    page.getByRole("heading", { name: "2023년을 돌아보는 날" }),
  ).toBeVisible();
  await expect(page.getByText(title)).toBeVisible();
  await checkScreen("2024-01 연간 회고 배너", false);

  await page.goto("/2027/01");
  const banner = page.getByTestId("month-banner");
  await expect(
    banner.getByRole("heading", { name: "2026년을 돌아보는 날" }),
  ).toBeVisible();
  await expect(banner.getByText("날짜를 정하는 중이에요")).toBeVisible();
  await checkScreen("2027-01 날짜 미정 연간 회고 배너", false);
});

test("F15 12월에 내년 1월이 처음 열리면 연도 보기에도 내년이 열린다", async ({
  page,
  checkScreen,
}) => {
  await stubConfirmedMeeting(page, "2027-01-09");
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByRole("grid", { name: "2027-01 달력" })).toBeVisible();
  await page.getByRole("button", { name: "연도 보기" }).click();
  await expect(page).toHaveURL("/2027");
  await expect(
    page.getByRole("link", { name: "2027", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("1년 회고", { exact: true })).toBeVisible();
  await checkScreen("2027-01 연도 표시", false);
  await page.getByRole("link", { name: "2026", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "2026년 기록" }),
  ).toBeAttached();
  await expect(page.getByText("2026 결산 · 준비 중")).toHaveCount(0);
});
