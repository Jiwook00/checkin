import { test as base, expect, type Page } from "@playwright/test";

export { expect };

// #190: 오늘이 12월 2일이어도 12월 날짜가 확정되기 전에는 `/`가 11월을 연다. 12월 화면으로 간다.
export async function goToDecember(page: Page) {
  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(page).toHaveURL("/2026/12");
}
// 업데이트 화면은 GitHub 릴리스 API를 부른다. CI 러너 주소는 호출 한도(403)에 걸릴 수 있어 가짜 응답을 준다
// 메뉴에는 로그아웃이 없고(#271), 프로필 화면의 설정 카드에서 로그아웃한다.
export async function openProfileFromMenu(page: Page) {
  const mobileMenu = page.getByRole("button", { name: "메뉴 열기" });
  const railProfile = page.getByRole("link", { name: "프로필", exact: true });
  await expect(
    mobileMenu.or(railProfile).filter({ visible: true }),
  ).toBeVisible();
  if (await mobileMenu.isVisible()) {
    await mobileMenu.click();
    await page
      .getByRole("dialog", { name: "탭 메뉴" })
      .getByRole("link", { name: "프로필", exact: true })
      .click();
  } else {
    await railProfile.click();
  }
  await expect(page).toHaveURL("/profile");
}

export async function mockReleases(page: Page) {
  await page.route(
    "https://api.github.com/repos/Jiwook00/checkin/releases",
    (route) =>
      route.fulfill({
        json: [
          {
            id: 1,
            tag_name: "v1.0.0",
            name: "v1.0.0",
            body: "### Features\n\n* 첫 릴리스",
            published_at: "2026-11-01T00:00:00Z",
            html_url: "https://github.com/Jiwook00/checkin/releases/tag/v1.0.0",
          },
        ],
      }),
  );
}

export const test = base.extend<{
  checkScreen: (name: string, fullPage?: boolean) => Promise<void>;
}>({
  checkScreen: async ({ page }, run, info) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error")
        errors.push(message.text() + " " + message.location().url);
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await run(async (name, fullPage = true) => {
      await test.step(name, async () => {
        const path = info.outputPath(name + ".png");
        await page.screenshot({ path, animations: "disabled", fullPage });
        await info.attach(name, { path, contentType: "image/png" });
        await expect
          .poll(() =>
            page.evaluate(() => {
              const root = document.documentElement;
              const scrollable = Array.from(
                document.querySelectorAll("*"),
              ).filter(
                (element) =>
                  // 일부러 옆으로 미는 줄(data-scroll-strip)은 페이지 가로 스크롤이 아니다 (#313)
                  !element.hasAttribute("data-scroll-strip") &&
                  ["auto", "scroll"].includes(
                    getComputedStyle(element).overflowX,
                  ),
              );
              return [root, ...scrollable]
                .filter((element) => element.scrollWidth > element.clientWidth)
                .map((element) => ({
                  tag: element.tagName,
                  width: element.clientWidth,
                  content: element.scrollWidth,
                }));
            }),
          )
          .toEqual([]);
        await expect
          .poll(() =>
            page.evaluate(() =>
              Array.from(document.images)
                .filter((img) => !img.complete || img.naturalWidth === 0)
                .map((img) => img.currentSrc || img.src),
            ),
          )
          .toEqual([]);
        expect(errors).toEqual([]);
      });
    });
    expect(errors).toEqual([]);
  },
});
