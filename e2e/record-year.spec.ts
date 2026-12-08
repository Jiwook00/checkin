import { expect, test } from "./screen";

// 시드: 1월 회고 1편(2월 모임), 10월 회고 2편(11월 모임), 11월 회고 2편(12월 모임). 오늘은 12월 2일이다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
});

const year = "/2026";
const cell = (page: import("@playwright/test").Page, month: number) =>
  page.getByTestId("year-month").nth(month - 1);

// 입력 방식으로 나누므로 두 화면 폭에서 모두 돈다(마우스: 올리면, 터치: 누르면).
test.describe("마우스", () => {
  test("F7 달력의 연도 펼치기로 연도 보기에 가고, 마우스를 올리면 얼굴 말풍선이 뜨고, 달을 누르면 그 달로 간다", async ({
    page,
    checkScreen,
  }) => {
    await page.getByRole("button", { name: "연도 보기" }).click();
    await expect(page).toHaveURL(year);
    await expect(page.getByTestId("year-month")).toHaveCount(12);
    await expect(page.getByRole("link", { name: "2026" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByText(/결산/)).toHaveCount(0);

    // G3 모임 날 위로 얼굴 말풍선
    const november = cell(page, 11);
    await expect(page.getByTestId("year-bubble")).toHaveCount(0);
    await november.getByRole("button", { name: /11월 모임/ }).hover();
    const bubble = page.getByTestId("year-bubble");
    await expect(bubble).toBeVisible();
    await expect(bubble.getByTestId("year-bubble-face")).toHaveCount(2);
    await expect(bubble).toContainText("2명");
    const day = await november.locator("[data-meeting-day]").boundingBox();
    const box = await bubble.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(day!.y);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await checkScreen("연도 보기 마우스");

    // 사람별 보기: 그 사람의 점만 진하게, 쓰지 않은 달은 흐리게
    await page.getByRole("button", { name: "민지", exact: true }).click();
    await expect(november.locator('[data-dot-dim="false"]')).toHaveCount(1);
    await expect(november.locator('[data-dot-dim="true"]')).toHaveCount(1);
    await expect(cell(page, 2)).toHaveAttribute("data-muted", "true");
    await expect(cell(page, 12)).toHaveAttribute("data-muted", "false");
    await page.getByRole("button", { name: "전체", exact: true }).click();
    await expect(cell(page, 2)).toHaveAttribute("data-muted", "false");

    // 연도 탭은 기록을 쌓고, 지난 해에는 결산 자리가 있다
    await page.getByRole("link", { name: "2025" }).click();
    await expect(page).toHaveURL("/2025");
    await expect(page.getByText("2025 결산 · 준비 중")).toBeVisible();
    await expect(page.getByTestId("year-month")).toHaveCount(12);
    await page.goBack();
    await expect(page).toHaveURL(year);

    // 시드의 11월 모임도 V11의 고정 날짜를 사용한다.
    await expect(cell(page, 2)).toHaveAttribute(
      "data-status",
      "past-confirmed",
    );
    await expect(cell(page, 1)).toHaveAttribute("data-status", "past-empty");
    await expect(cell(page, 11)).toHaveAttribute(
      "data-status",
      "past-confirmed",
    );
    await expect(november.locator("[data-meeting-day]")).toHaveText(["14"]);
    await expect(cell(page, 12)).toHaveAttribute("data-status", "upcoming");
    await page.getByRole("link", { name: "2023" }).click();
    await expect(cell(page, 1)).toHaveAttribute(
      "data-status",
      "before-records",
    );
    await expect(cell(page, 7).locator("[data-meeting-day]")).toHaveText(["3"]);
    await checkScreen("연도 보기 2023");
    await page.goBack();

    await november.getByRole("button", { name: /11월 모임/ }).click();
    await expect(page).toHaveURL("/2026/11");
    await expect(
      page.getByRole("heading", { name: "10월을 돌아보는 날" }),
    ).toBeVisible();
    const calendar = page.getByRole("grid", { name: "2026-11 달력" });
    await expect(calendar.getByRole("button", { name: /모임 날/ })).toHaveCount(
      1,
    );
    await expect(
      calendar.getByRole("button", { name: "2026-11-14 모임 날" }),
    ).toBeVisible();
    await checkScreen("11월 모임 날짜");
    await page.goBack();
    await expect(page).toHaveURL(year);
  });
});

test.describe("터치", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("F7 달을 누르면 글 목록 말풍선이 뜨고, 글을 누르면 열리고, 바깥이나 Esc로 닫힌다", async ({
    page,
    checkScreen,
  }) => {
    await page.getByRole("button", { name: "연도 보기" }).tap();
    await expect(page).toHaveURL(year);
    const november = cell(page, 11).getByRole("button", { name: /11월 모임/ });
    await expect(
      page.getByRole("dialog", { name: "11월 모임 글 목록" }),
    ).toHaveCount(0);

    await november.tap();
    const dialog = page.getByRole("dialog", { name: "11월 모임 글 목록" });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(year);
    await expect(page.getByTestId("year-bubble")).toHaveCount(0);
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await checkScreen("연도 보기 터치 말풍선");

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await november.tap();
    await expect(dialog).toBeVisible();
    await page.getByText(/^모임 \d+번/).tap();
    await expect(dialog).toHaveCount(0);

    await november.tap();
    await dialog
      .getByRole("button", { name: /10월 회고: 이직 준비 한 달/ })
      .tap();
    await expect(page).toHaveURL(/\/2026\/11\/[\w-]+$/);
    await expect(
      page
        .getByRole("article", { name: "회고 읽기" })
        .getByRole("heading", { level: 1 }),
    ).toHaveText("10월 회고: 이직 준비 한 달");
    await page.goBack();
    await expect(page).toHaveURL(year);

    await november.tap();
    await dialog.getByRole("button", { name: "11월 화면으로 →" }).tap();
    await expect(page).toHaveURL("/2026/11");
  });
});
