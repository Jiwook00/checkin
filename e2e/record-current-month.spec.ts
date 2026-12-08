import { expect, test } from "./screen";

test("#199 다른 달에서 이번 달로 돌아오면 버튼이 숨는다", async ({
  page,
  checkScreen,
}, info) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  // 12월 날짜가 확정되기 전이라 처음 열리는 달은 지난 11월 모임이다 (#190)
  await expect(page.getByRole("grid", { name: "2026-11 달력" })).toBeVisible();
  const returnButton = page.getByRole("button", {
    name: "이번 달로",
    exact: true,
  });
  await expect(returnButton).toHaveCount(0);

  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(page).toHaveURL("/2026/12");
  await expect(returnButton).toBeVisible();
  const yearButton = page.getByRole("button", { name: "연도 보기" });
  const returnBox = (await returnButton.boundingBox())!;
  const yearBox = (await yearButton.boundingBox())!;
  expect(returnBox.y).toBe(yearBox.y);
  expect(returnBox.x + returnBox.width).toBeLessThanOrEqual(yearBox.x);

  const tooltip = page.getByRole("tooltip", { name: "이번 달로" });
  await expect(tooltip).toBeHidden();
  if (info.project.name === "1280px") {
    await returnButton.hover();
    await expect(tooltip).toBeVisible();
  }
  await checkScreen("다른 달");

  await returnButton.click();
  await expect(page).toHaveURL("/2026/11");
  await expect(page.getByRole("grid", { name: "2026-11 달력" })).toBeVisible();
  await expect(returnButton).toHaveCount(0);
  await checkScreen("이번 달");

  await page.getByRole("button", { name: "다음 달" }).click();
  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(page).toHaveURL("/2027/01");
  await returnButton.click();
  await expect(page).toHaveURL("/2026/11");
  await expect(returnButton).toHaveCount(0);
});
