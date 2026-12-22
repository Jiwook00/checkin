import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

async function openRecord(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByTestId("month-banner")).toBeVisible();
}

test("F42 출시 기간에 기록에서 내 체크아웃을 열 수 있다", async ({
  page,
  checkScreen,
}) => {
  await openRecord(page, "2026-12-20T12:00:00+09:00");
  const card = page.getByRole("link", { name: /2026 체크아웃/ });
  await expect(card).toContainText(
    "내 한 해부터 넘겨 보고, 여덟 명 모두의 것도",
  );
  await expect(page.getByRole("button", { name: "닫기" })).toHaveCount(0);
  await checkScreen("checkout-banner-on");
  await card.click();
  await expect(page).toHaveURL(/\/checkout\/2026/);
});

test("F42 출시 기간이 지나면 체크아웃 카드가 없다", async ({ page }) => {
  await openRecord(page, "2027-02-01T00:00:00+09:00");
  await expect(page.getByRole("link", { name: /2026 체크아웃/ })).toHaveCount(
    0,
  );
});
