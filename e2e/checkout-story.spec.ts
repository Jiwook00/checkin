import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

// #327 체크아웃 장 틀 (V66~V69, F45). 진짜 장이 없어서 개발 전용 미리보기(/dev/checkout-story)의 빈 장으로 본다.
const path = "/dev/checkout-story?shell";
const stage = (page: Page) => page.getByRole("group", { name: /./ }).first();
const bar = (page: Page) => page.getByRole("list", { name: /장 중/ });

async function tap(page: Page, side: "left" | "right") {
  const box = await stage(page).boundingBox();
  if (!box) throw new Error("stage");
  await page.mouse.click(
    box.x + box.width * (side === "left" ? 0.15 : 0.7),
    box.y + box.height * 0.5,
  );
}

test("F45 탭으로 장을 넘기고, 움직이는 중 탭은 끝 상태만 만들며, 이전 장은 끝 상태다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(path);
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
  await checkScreen("checkout-story-cover");

  await tap(page, "right"); // 움직이는 중 → 끝 상태, 장은 그대로
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
  await tap(page, "right"); // 다음 장
  await expect(bar(page)).toHaveAccessibleName("5장 중 2장");
  await expect(page.getByText("첫 문장")).toBeVisible();
  await expect(page.locator(".story-scene")).toHaveCount(1); // 전환이 끝나 밀려난 장이 치워졌다
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
  await checkScreen("checkout-story-second");

  await page.keyboard.press("ArrowRight"); // 끝 상태
  await page.keyboard.press("ArrowRight"); // 다음
  await expect(bar(page)).toHaveAccessibleName("5장 중 3장");
  await tap(page, "left"); // 이전: 다시 재생하지 않는다
  await expect(bar(page)).toHaveAccessibleName("5장 중 2장");
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
});

test("F45 현재 장은 해시로 남고 새로고침해도 그 장이며 뒤로 가기 기록은 쌓이지 않는다", async ({
  page,
}) => {
  await page.goto(path);
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
  const before = await page.evaluate(() => history.length);
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/#c=2$/);
  expect(await page.evaluate(() => history.length)).toBe(before);
  await page.reload();
  await expect(bar(page)).toHaveAccessibleName("5장 중 2장");
});

test("F45 건너뛰기는 한 장 요약으로 가고, 다시 열면 요약부터이며 처음부터 다시 볼 수 있다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(path);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(bar(page)).toHaveAccessibleName("5장 중 5장");
  await expect(page.getByRole("button", { name: "건너뛰기" })).toHaveCount(0);
  await expect(page.locator(".story-scene.done:only-of-type")).toHaveCount(1);
  await checkScreen("checkout-story-summary");

  await page.goto(path); // 해시 없이 다시 열기
  await expect(bar(page)).toHaveAccessibleName("5장 중 5장");
  await page.getByRole("button", { name: "처음부터 다시 보기" }).click();
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
});

test("F45 데이터 없는 장은 목록에서 빠지고 진행 칸도 준다", async ({
  page,
}) => {
  await page.goto(path);
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
  await page.getByRole("button", { name: /자주 쓴 말 장 빼기/ }).click();
  await expect(bar(page)).toHaveAccessibleName("4장 중 1장");
});

test("F45 가장자리 24px에서 시작한 손짓은 무시하고 가운데에서 밀면 넘긴다", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  const box = await stage(page).boundingBox();
  if (!box) throw new Error("stage");
  const y = box.y + box.height / 2;
  const swipe = async (from: number, to: number) => {
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(to, y, { steps: 5 });
    await page.mouse.up();
  };
  await swipe(box.x + 10, box.x + 130); // 가장자리에서 시작
  await expect(bar(page)).toHaveAccessibleName("5장 중 1장");
  await swipe(box.x + box.width / 2 + 60, box.x + box.width / 2 - 60);
  await expect(bar(page)).toHaveAccessibleName("5장 중 2장");
});

test("F45 움직임 줄이기면 전환 없이 바로 끝 상태다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await expect(bar(page)).toHaveAccessibleName("5장 중 2장");
  await expect(page.locator(".story-scene")).toHaveCount(1);
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
});
