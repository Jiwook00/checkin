import { expect, test } from "./screen";
import type { Page } from "@playwright/test";

// V154 표지에서 숫자 장으로 넘어갈 때 숫자와 얼굴 줄이 자리를 옮겨 이어진다 (#395 후속)
const open = async (page: Page, profile = "many") => {
  await page.goto(`/dev/checkout-story?profile=${profile}`);
  await expect(page.locator("[data-cover-tier]")).toBeVisible();
  // 표지 움직임이 끝날 때까지
  await expect(page.locator(".story-scene.done [data-cover-tier]")).toBeVisible(
    {
      timeout: 5000,
    },
  );
};
const out = (page: Page) => page.locator(".story-morph-out");
const arriving = (page: Page, key: string) =>
  page.locator(`.story-morph-in [data-morph="${key}"]`);
const moving = (page: Page, key: string) =>
  page
    .locator(`.story-scene:not([aria-hidden]) [data-morph="${key}"]`)
    .evaluate(
      (el) =>
        el.getAnimations().filter((a) => a.playState === "running").length,
    );

for (const profile of ["many", "few", "no-photo"]) {
  test(`V154 짝이 있는 숫자·얼굴은 옮겨 가고 나머지는 빠진다 (${profile})`, async ({
    page,
  }) => {
    await open(page, profile);
    await page.keyboard.press("ArrowRight");
    await expect(out(page)).toHaveCount(1);
    // 들어오는 장의 글꼴이 준비되면 숫자 장의 같은 요소가 표지 자리에서 움직인다
    await expect.poll(() => moving(page, "num-편")).toBeGreaterThan(0);
    expect(await moving(page, "face-6")).toBeGreaterThan(0);
    await expect(
      page.locator('.story-morph-out [data-morph="face-6"]'),
    ).toBeHidden();
    // 옮겨 온 숫자는 0부터 세지 않고 그 값이다
    await expect(arriving(page, "num-편")).toHaveText(
      profile === "many" ? "12" : "2",
    );
    // 짝이 없는 표지 요소(제목)도 움직이며 빠진다
    expect(
      await out(page)
        .locator("header")
        .evaluate((el) => el.getAnimations().length),
    ).toBeGreaterThan(0);
    // 0.9초 안에 표지가 걷힌다
    await expect(out(page)).toHaveCount(0, { timeout: 1200 });
    await expect(
      page.getByRole("list", { name: "글을 쓴 달" }).getByRole("listitem"),
    ).toHaveCount(11);
  });
}

test("V154 옮기는 중에 탭하면 바로 끝 상태다", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => moving(page, "num-편")).toBeGreaterThan(0);
  await page.keyboard.press("ArrowRight");
  await expect(out(page)).toHaveCount(0, { timeout: 150 });
  expect(await moving(page, "num-편")).toBe(0);
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
});

test("V154 뒤로 가기와 움직임 줄이기에서는 옮기지 않는다", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expect(out(page)).toHaveCount(0, { timeout: 1500 });
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".story-in-prev")).toHaveCount(1);
  await expect(out(page)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("[data-cover-tier]")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("번 썼어요").first()).toBeVisible();
  await expect(out(page)).toHaveCount(0);
});
