import { expect, test } from "./screen";

for (const profile of ["many", "few", "no-photo"]) {
  test(`V100–V107 V154 표지·숫자·첫 문장 ${profile}`, async ({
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
      // V104 사진 수로 틀이 정해진다 (many 4장 · few 1장 · no-photo 0장)
      const photos = { many: 4, few: 1, "no-photo": 0 }[profile]!;
      await expect(page.locator("[data-cover-tier]")).toHaveAttribute(
        "data-cover-tier",
        { many: "full", few: "one", "no-photo": "none" }[profile]!,
      );
      await expect(page.locator("[data-cover-piece='photo']")).toHaveCount(
        photos,
      );
      // V105 숫자는 환산 없이, V106 한 줄은 coverLine이 있으면 "올해"
      await expect(page.locator("[data-cover-piece='line']")).toContainText(
        profile === "many" ? "올해" : "6월",
      );
      // V100 조각은 제목 칸에 겹치지 않는다
      const title = await page
        .getByRole("heading", { name: "2026 체크아웃" })
        .boundingBox();
      for (const box of await page
        .locator("[data-cover-piece]")
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().toJSON()),
        )) {
        expect(
          box.bottom <= title!.y || box.top >= title!.y + title!.height,
        ).toBe(true);
      }
      // V107 바닥 띠는 11칸, 쓴 달만 얼굴
      await expect(page.locator("[data-cover-strip] li")).toHaveCount(11);
      await expect(page.locator("[data-cover-strip] li svg")).toHaveCount(
        profile === "many" ? 10 : 2,
      );
      await checkScreen(`${width}-cover`);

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
      await page.keyboard.press("ArrowRight");
      await expect(page.getByText("작은 화분을 창가에 옮겼다.")).toBeVisible();
      await expect(page.getByText(/1월.*창가의 화분/)).toBeVisible();
      await checkScreen(`${width}-first`);
    }
  });
}
