import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

const banner = (page: Page) =>
  page.getByRole("region", { name: "2026 체크아웃 안내" });

async function openRecord(page: Page, now: string) {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByTestId("month-banner")).toBeVisible();
}

// 진입점 스위치(CHECKOUT_ENTRY_ENABLED)가 꺼진 동안의 기준 (V61).
// URL로 직접 여는 길은 checkout.spec.ts(F36~)가 지킨다.
// 켠 상태(기간·닫기)는 src/lib/checkout-banner.test.ts가 지킨다.
test("F42 스위치가 꺼져 있으면 기간 안에도 띠가 없고 기록 화면 맨 위는 달 배너다", async ({
  page,
  checkScreen,
}) => {
  await openRecord(page, "2026-12-20T12:00:00+09:00");
  await expect(banner(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /체크아웃/ })).toHaveCount(0);
  await checkScreen("checkout-banner-off");
});
