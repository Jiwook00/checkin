import { expect, test } from "./screen";

test.use({ reducedMotion: "reduce" });

test("V130–V136 전체 미리보기에서 마지막 네 장과 관람자 조건을 확인한다", async ({
  page,
}) => {
  await page.goto("/dev/checkout-story?profile=many#c=12");
  await expect(page.getByRole("group", { name: "나의 기록" })).toBeVisible();
  await expect(page.getByRole("list", { name: "16장 중 12장" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("group", { name: "모임" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("button", { name: "이미지로 저장" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("region", { name: "1월 16일 시간 고르기" }),
  ).toBeVisible();

  await page.goto("/dev/checkout-story?profile=many&viewer=guest#c=14");
  await expect(page.getByRole("group", { name: "한 장 요약" })).toBeVisible();
  await expect(page.getByRole("button", { name: "이미지로 저장" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "링크 복사" })).toHaveCount(0);
  // 남의 것에는 1월 시간 장이 없어 요약 다음이 바로 멤버 고르기다 (V142·V143)
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("group", { name: "다른 멤버의 체크아웃" }),
  ).toBeVisible();
});
