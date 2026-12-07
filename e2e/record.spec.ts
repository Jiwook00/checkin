import { expect, test } from "./screen";

// 시드: 10월 회고 2편(11월 모임), 11월 회고 2편(12월 모임). 오늘은 12월 2일이라 12월 12일 모임이 다가온다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/dev/record");
  await page.getByRole("button", { name: "서연", exact: true }).click();
});

test("F10 /dev/record는 이번 모임 달을 열고 달력으로 다른 모임 달에 간다", async ({
  page,
  checkScreen,
}) => {
  const cards = page.getByTestId("record-card");
  await expect(
    page.getByRole("heading", { name: "11월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(2);
  // 다가오는 모임 달: D-day, 글 추가, 초대 카드
  await expect(page.getByText("D-10", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /\+ 내 회고 올리기/ }),
  ).toBeVisible();
  await expect(page.getByText("이달의 공통 질문")).toBeVisible();
  await checkScreen("다가오는 모임 달");

  // G1 배너 얼굴 ↔ 카드가 서로 강조한다
  const face = page.getByTestId("banner-face").first();
  await face.hover();
  await expect(page.locator('[data-highlighted="true"]')).toHaveCount(1);
  await cards.nth(1).hover();
  await expect(page.locator('[data-up="true"]')).toHaveCount(1);

  await page.getByRole("button", { name: "이전 달" }).click();
  await expect(
    page.getByRole("heading", { name: "10월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(2);
  await expect(page.getByText("10월 회고: 이직 준비 한 달")).toBeVisible();
  await expect(page.getByText("2명이 썼어요")).toBeVisible();
  await expect(page.getByText(/^D-\d+$/)).toHaveCount(0);
  await expect(page.getByText("이달의 공통 질문")).toHaveCount(0);
  await checkScreen("지난 모임 달");

  await page.getByRole("button", { name: "다음 달" }).click();
  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(
    page.getByRole("heading", { name: "12월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole("button", { name: "다음 달" })).toBeDisabled();
});
