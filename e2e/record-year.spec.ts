import type { Locator, Page } from "@playwright/test";
import type { Retrospective } from "../src/types";
import { expect, test } from "./screen";

// 시드: 1월 회고 1편(2월 모임), 10월 회고 2편(11월 모임), 11월 회고 2편(12월 모임). 오늘은 12월 2일이다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
});

const signIn = (page: Page) =>
  page.getByRole("button", { name: "서연", exact: true }).click();

const year = "/2026";
const cell = (page: Page, month: number) =>
  page.getByTestId("year-month").nth(month - 1);

async function expectTailAtMeetingDay(
  page: Page,
  bubble: Locator,
  tail: Locator,
  meetingDay: Locator,
) {
  await expect(bubble).toBeVisible();
  await expect
    .poll(async () => {
      const day = (await meetingDay.boundingBox())!;
      const tip = (await tail.boundingBox())!;
      return Math.abs(day.x + day.width / 2 - (tip.x + tip.width / 2));
    })
    .toBeLessThanOrEqual(1);
  const box = (await bubble.boundingBox())!;
  const day = (await meetingDay.boundingBox())!;
  const tip = (await tail.boundingBox())!;
  const above = box.y < day.y;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  const gap = above
    ? day.y - (tip.y + tip.height)
    : tip.y - (day.y + day.height);
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(12);
}

// 입력 방식으로 나누므로 두 화면 폭에서 모두 돈다(마우스: 올리면, 터치: 누르면).
test.describe("마우스", () => {
  test("F7 G3 얼굴 말풍선의 꼬리가 요일과 관계없이 모임 날짜를 가리킨다", async ({
    page,
    checkScreen,
  }) => {
    // 시드에 없는 모임 달에도 글 목록 조회 응답에 가짜 회고를 넣는다.
    await page.route("**/rest/v1/checkin_retrospectives?*", async (route) => {
      const response = await route.fetch();
      const articles: Retrospective[] = await response.json();
      const samples = ["2023-04", "2023-05", "2023-12", "2024-12", "2025-10"];
      await route.fulfill({
        response,
        json: [
          ...articles,
          ...samples.map((session) => ({
            ...articles[0],
            id: `sample-${session}`,
            session,
          })),
        ],
      });
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(page);
    await page.getByRole("button", { name: "연도 보기" }).click();

    const dates = [
      ["2026", 2, 8, "일"],
      ["2026", 11, 14, "토"],
      ["2026", 12, 12, "토"],
      ["2025", 1, 10, "금"],
      ["2025", 11, 3, "월"],
      ["2024", 1, 3, "수"],
      ["2023", 5, 9, "화"],
      ["2023", 6, 1, "목"],
    ] as const;
    for (const [year, month, date, weekday] of dates) {
      await test.step(`${year}년 ${month}월 ${date}일 ${weekday}요일`, async () => {
        await page.getByRole("link", { name: year, exact: true }).click();
        // 2025년과 2026년 1월은 모임 날짜가 같다. 날짜만 기다리면 이전 연도 칸이 통과한다.
        const monthKey = `${year}-${String(month).padStart(2, "0")}`;
        const tile = page
          .getByTestId("year-month")
          .and(page.locator(`[data-month="${monthKey}"]`));
        const meetingDay = tile.locator("[data-meeting-day]");
        await expect(meetingDay).toHaveText(String(date));
        await tile
          .getByRole("button", { name: new RegExp(`${month}월 모임`) })
          .hover();
        const bubble = page.getByTestId("year-bubble");
        await expect(bubble).toContainText(
          `${month}.${String(date).padStart(2, "0")} ${weekday}`,
        );
        if (year === "2026" && month === 2) {
          await expect(bubble).toHaveAttribute("data-side", "above");
        }
        await expectTailAtMeetingDay(
          page,
          bubble,
          bubble.locator(":scope > span:last-child"),
          meetingDay,
        );
        if (
          (year === "2026" && (month === 2 || month === 11)) ||
          (year === "2023" && month === 5)
        ) {
          await checkScreen(`${year}-${month} 모임 날짜 말풍선`, false);
        }
      });
    }
  });

  test("F7 달력의 연도 펼치기로 연도 보기에 가고, 마우스를 올리면 얼굴 말풍선이 뜨고, 달을 누르면 그 달로 간다", async ({
    page,
    checkScreen,
  }) => {
    await signIn(page);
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

  test("F7 2월 모임 글 목록 말풍선의 꼬리가 2월 8일을 가리킨다", async ({
    page,
    checkScreen,
  }) => {
    await signIn(page);
    await page.getByRole("button", { name: "연도 보기" }).tap();
    await expect(page).toHaveURL(year);
    const february = cell(page, 2);
    const meetingDay = february.locator("[data-meeting-day]");
    await expect(meetingDay).toHaveText("8");
    await february.getByRole("button", { name: /2월 모임/ }).tap();
    const dialog = page.getByRole("dialog", { name: "2월 모임 글 목록" });
    await expectTailAtMeetingDay(
      page,
      dialog,
      dialog.locator(":scope > span[aria-hidden=true]"),
      meetingDay,
    );
    await checkScreen("2026-2 모임 글 목록 말풍선", false);
  });

  test("F7 달을 누르면 글 목록 말풍선이 뜨고, 글을 누르면 열리고, 바깥이나 Esc로 닫힌다", async ({
    page,
    checkScreen,
  }) => {
    await signIn(page);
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
