import type { Page } from "@playwright/test";
import { expect, mockReleases, test } from "./screen";

async function openMenu(page: Page) {
  const menu = page.getByRole("button", { name: "메뉴 열기" });
  if (await menu.isVisible()) {
    await menu.click();
    return page.getByRole("dialog", { name: "탭 메뉴" });
  }
  return page.getByRole("navigation");
}

test("D2 D5 둘러보기에서 Supabase 요청 없이 기록·일정·업데이트·프로필을 읽는다", async ({
  page,
  checkScreen,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).host === "127.0.0.1:54321")
      requests.push(request.url());
  });
  await mockReleases(page);
  await page.goto("/demo");
  const firstCard = page.getByTestId("record-card").first();
  await expect(firstCard).toBeVisible();
  await expect(page.getByTestId("month-banner")).toContainText("2026년");
  await checkScreen("demo-record");

  const menu = await openMenu(page);
  for (const name of ["사진첩", "관리", "글쓰기"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await menu.getByRole("link", { name: "일정", exact: true }).click();
  await expect(page).toHaveURL("/demo/vote");
  await expect(page.getByText("4/5명 투표")).toBeVisible();
  await checkScreen("demo-vote");

  await (await openMenu(page)).getByRole("link", { name: "업데이트" }).click();
  await expect(page).toHaveURL("/demo/updates");
  await expect(page.getByRole("heading", { name: "v1.0.0" })).toBeVisible();
  await checkScreen("demo-updates");

  await (await openMenu(page)).getByRole("link", { name: "프로필" }).click();
  await expect(page).toHaveURL("/demo/profile");
  await expect(page.getByRole("heading", { name: "도토리" })).toBeVisible();
  const received = page.locator("a[href*='#comment-']");
  await expect(received).toHaveCount(3);
  await checkScreen("demo-profile");

  await received.first().click();
  await expect(page).toHaveURL(/\/demo\/202[67]\/\d{2}\/[\w-]+#comment-/);
  await expect(page.getByRole("article", { name: "회고 읽기" })).toBeVisible();
  const commentId = new URL(page.url()).hash.slice(1);
  await expect(page.locator(`[id="${commentId}"]`)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("D5 둘러보기 연도 보기는 2026년 2월부터 기록을 보여 준다", async ({
  page,
}) => {
  await page.goto("/demo/2026");
  await expect(
    page.getByRole("link", { name: "2027", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "2025", exact: true }),
  ).toHaveCount(0);
  const months = page.getByTestId("year-month");
  await expect(
    months.and(page.locator('[data-month="2026-01"]')),
  ).toHaveAttribute("data-status", "before-records");
  await expect(
    months.and(page.locator('[data-month="2026-02"]')),
  ).toHaveAttribute("data-status", "past-confirmed");
});

test("D9 둘러보기에서 사진첩·글쓰기·관리 주소는 첫 화면으로 돌아간다", async ({
  page,
}) => {
  for (const path of [
    "/photos",
    "/write",
    "/write/example",
    "/admin",
    "/admin/reminders",
  ]) {
    await page.goto(`/demo${path}`);
    await expect(page).toHaveURL("/demo", { timeout: 3000 });
  }
});
