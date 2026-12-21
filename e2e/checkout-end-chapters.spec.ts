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

for (const profile of ["many", "few"]) {
  test(`V145 이미지로 저장은 1080×1350 이미지를 시트에 띄우고 길게 눌러 저장을 안내한다 (${profile})`, async ({
    page,
    checkScreen,
  }, info) => {
    await page.goto(`/dev/checkout-story?profile=${profile}`);
    await page.getByRole("button", { name: "건너뛰기" }).click();
    await expect(page.getByRole("group", { name: "한 장 요약" })).toBeVisible();
    await page.getByRole("button", { name: "이미지로 저장" }).click();
    const sheet = page.getByRole("dialog", { name: "공유 이미지" });
    await expect(
      sheet.getByText("이미지를 길게 눌러 저장하세요"),
    ).toBeVisible();
    const img = sheet.getByRole("img", { name: "2026 체크아웃 한 장 요약" });
    await expect(img).toHaveAttribute("src", /^data:image\/png;base64,/);
    const size = await img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      return [el.naturalWidth, el.naturalHeight];
    });
    expect(size).toEqual([1080, 1350]);
    await checkScreen(`checkout-share-sheet-${profile}`, false);

    // 만든 이미지 샘플을 결과 폴더에 남긴다 (시드 데이터)
    const src = (await img.getAttribute("src"))!;
    await info.attach(`checkout-share-${profile}.png`, {
      body: Buffer.from(src.split(",")[1]!, "base64"),
      contentType: "image/png",
    });

    // 시트 안을 눌러도 장이 넘어가지 않는다
    await img.click();
    await expect(page.getByRole("group", { name: "한 장 요약" })).toBeVisible();
    await sheet.getByRole("button", { name: "닫기" }).click();
    await expect(sheet).toHaveCount(0);
  });
}
