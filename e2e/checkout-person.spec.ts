import { expect, test } from "./screen";

// #330 체크아웃 자주 쓴 말·주제·한 줄들·이어진 이야기 (V110~V115, F46). 개발 전용 미리보기(/dev/checkout-person)의 지어낸 시드로 본다.
const path = "/dev/checkout-person";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("F46 많이 쓴 사람: 네 장이 끝 상태로 넘치지 않고, 낱말 3개·주제 5개·한 줄 11개·카드 4장이 보인다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(`${path}#c=1`);
  const scene = page.locator(".story-scene.done");
  await expect(scene.locator("[data-fly]")).toHaveCount(3);
  await expect(scene.locator("[data-sent]")).toHaveCount(7);
  await expect(scene.getByText("14번")).toBeVisible();
  await checkScreen("words-many", false);

  await page.keyboard.press("ArrowRight");
  await expect(scene.locator("li")).toHaveCount(5);
  await expect(scene.getByText("8개월")).toBeVisible();
  await checkScreen("themes-many", false);

  await page.keyboard.press("ArrowRight");
  await expect(scene.locator("li")).toHaveCount(11);
  await expect(scene.getByText("11월")).toBeVisible();
  await checkScreen("lines-many", false);

  await page.keyboard.press("ArrowRight");
  await expect(scene.getByText("8달 뒤")).toBeVisible();
  await expect(scene.getByText("1달 뒤")).toHaveCount(0);
  await expect(scene.getByText("7달 뒤")).toBeVisible();
  await checkScreen("stories-many", false);
});

test("F46 적게 쓴 사람: 빈칸이 접히고 이야기 하나는 카드가 크다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(`${path}#c=1`);
  await page.getByRole("button", { name: "적게 쓴 사람으로" }).click();
  const scene = page.locator(".story-scene.done");
  await expect(scene.locator("[data-fly]")).toHaveCount(2);
  await checkScreen("words-few", false);

  await page.keyboard.press("ArrowRight");
  await expect(scene.locator("li")).toHaveCount(1);
  await checkScreen("themes-few", false);

  await page.keyboard.press("ArrowRight");
  await expect(scene.getByText("1월", { exact: true })).toBeVisible();
  await expect(scene.getByText("3–4월")).toBeVisible();
  await expect(scene.getByText("7–11월")).toBeVisible();
  await checkScreen("lines-few", false);

  await page.keyboard.press("ArrowRight");
  await expect(scene.getByText("4달 뒤")).toBeVisible();
  await checkScreen("stories-few", false);
});
