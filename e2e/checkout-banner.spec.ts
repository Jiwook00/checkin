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

test("F42 기간 안에는 달 배너 위에 띠가 흐름대로 놓이고 누르면 체크아웃으로 간다", async ({
  page,
  checkScreen,
}) => {
  await openRecord(page, "2026-12-12T12:00:00+09:00");
  const strip = banner(page);
  await expect(strip).toContainText("2026 체크아웃이 도착했어요");
  await checkScreen("checkout-banner");

  // 내용을 가리지 않는다: 띠 아래에서 달 배너가 시작한다
  const stripBox = (await strip.boundingBox())!;
  const monthBox = (await page.getByTestId("month-banner").boundingBox())!;
  expect(stripBox.y + stripBox.height).toBeLessThanOrEqual(monthBox.y);

  await strip.getByRole("link", { name: /2026 체크아웃이 도착했어요/ }).click();
  await expect(page).toHaveURL("/checkout/2026");
});

test("F42 닫기 버튼(44px)으로 닫으면 새로 고쳐도 다시 보이지 않는다", async ({
  page,
}) => {
  await openRecord(page, "2027-01-31T20:00:00+09:00");
  await expect(banner(page)).toBeVisible();
  const close = banner(page).getByRole("button", { name: "닫기" });
  const box = (await close.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(banner(page)).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId("month-banner")).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test("F42 기간 밖에는 띠가 없다", async ({ page }) => {
  await openRecord(page, "2026-12-11T12:00:00+09:00");
  await expect(banner(page)).toHaveCount(0);
});
