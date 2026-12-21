import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

async function openRecord(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByTestId("month-banner")).toBeVisible();
}

// 진입점 스위치(CHECKOUT_ENTRY_ENABLED)가 꺼진 동안의 기준 (V61).
// URL로 직접 여는 길은 checkout.spec.ts(F36~)가 지킨다.
// 켠 상태의 기간은 src/lib/checkout-banner.test.ts, 카드 자리는 RecordContextPanel.test.tsx(V57)가 지킨다.
test("F42 스위치가 꺼져 있으면 기간 안에도 왼쪽 칸에 체크아웃 카드가 없다", async ({
  page,
  checkScreen,
}) => {
  await openRecord(page, "2026-12-20T12:00:00+09:00");
  await expect(page.getByRole("link", { name: /체크아웃/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "닫기" })).toHaveCount(0);
  await checkScreen("checkout-banner-off");
});
