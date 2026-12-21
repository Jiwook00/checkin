import { expect, test } from "./screen";

for (const profile of ["many", "few", "no-photo"]) {
  test(`V100–V102 표지·첫 문장·숫자 ${profile}`, async ({
    page,
    checkScreen,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of info.project.name === "390px" ? [390, 360] : [1280]) {
      await page.setViewportSize({ width, height: 844 });
      const path = `/dev/checkout-story?profile=${profile}`;
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: "2026 체크아웃" }),
      ).toBeVisible();
      await expect(page.locator("[data-cover-piece]")).toHaveCount(22);
      await expect(
        page.locator("[data-cover-flank][data-cover-piece='month']"),
      ).toHaveCount(2);
      await expect(page.locator("[data-cover-piece='photo']")).toHaveCount(
        profile === "no-photo" ? 0 : 2,
      );
      await checkScreen(`${width}-cover`);

      await page.keyboard.press("ArrowRight");
      await expect(page.getByText("작은 화분을 창가에 옮겼다.")).toBeVisible();
      await expect(page.getByText(/1월.*창가의 화분/)).toBeVisible();
      await checkScreen(`${width}-first`);

      await page.keyboard.press("ArrowRight");
      const many = profile === "many";
      await expect(
        page
          .getByText(many ? "10번 썼어요" : "2번 썼어요")
          .filter({ visible: true })
          .last(),
      ).toBeVisible();
      await expect(page.getByText("· 11번 모임 중")).toBeVisible();
      await expect(
        page.getByRole("list", { name: "글을 쓴 달" }).getByRole("listitem"),
      ).toHaveCount(11);
      await expect(
        page.getByLabel("1월 · 기본 얼굴").locator("svg"),
      ).toHaveCount(1);
      await expect(page.getByLabel("11월 · 글 없음")).toHaveText(/–/);
      await expect(page.getByText("11월 한 번 빠졌어요")).toHaveCount(
        many ? 1 : 0,
      );
      await expect(page.getByText("두드러진 숫자")).toHaveCount(many ? 1 : 0);
      await expect(
        page.getByText(many ? "12,345" : "890", { exact: true }),
      ).toBeVisible();
      await checkScreen(`${width}-numbers`);
    }
  });
}
