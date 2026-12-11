import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

// 시드 서연: 11월 세션 회고 1편(12월 모임), 그 글에 댓글 1개·반응 0개. 오늘은 12월 2일이다.
const ARTICLE = "00000000-0000-4000-b000-000000000004";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "서연", exact: true }),
  ).toBeHidden();
  await page.goto("/profile");
});

// 시드에는 디스코드를 연결한 멤버가 없어서, 멤버 조회 응답에만 연결된 것으로 덧씌운다.
// 스위치를 누르는 저장은 진짜 DB로 간다.
async function linkDiscord(page: Page) {
  await page.route(
    "**/rest/v1/checkin_members?*select=avatar_url*",
    async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as Record<string, unknown>;
      await route.fulfill({
        response,
        json: { ...body, discord_user_id: "1" },
      });
    },
  );
  await page.reload();
}

const stat = (page: Page, label: string) =>
  page.getByTestId("profile-stat").filter({ hasText: label });

test("F24 프로필에 내 기록이 보이고, 감정 줄·알림·로그아웃이 동작한다", async ({
  page,
  checkScreen,
}) => {
  await expect(
    page.getByRole("heading", { name: "서연", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("2026년 12월 모임부터 함께했어요")).toBeVisible();
  await expect(stat(page, "쓴 회고")).toContainText("1");
  await expect(stat(page, "연속 참여")).toContainText("1달");
  await expect(stat(page, "받은 반응·댓글")).toContainText("1");
  await checkScreen("프로필");

  // 감정 줄: 글이 있는 칸만 그 글의 얼굴을 보여 주고 글로 이어진다
  const mood = page.getByRole("region", { name: "감정 줄" });
  await expect(mood.getByRole("link")).toHaveCount(1);
  const december = mood.getByRole("link", { name: "2026년 12월 회고 열기" });
  const moodFace = december.locator("svg");
  await expect(moodFace).toBeVisible();
  const recentFace = page
    .getByRole("region", { name: "최근 글" })
    .getByRole("link", { name: /읽은 책 정리/ })
    .locator("svg");
  expect(await moodFace.innerHTML()).toBe(await recentFace.innerHTML());
  await expect(mood.locator("svg")).toHaveCount(1);
  await december.click();
  await expect(page).toHaveURL(`/2026/12/${ARTICLE}`);
  await page.goto("/profile");

  // 디스코드를 연결하지 않았으면 알림 스위치가 없다
  const settings = page.getByRole("region", { name: "설정" });
  await expect(settings).toBeVisible();
  await expect(page.getByRole("switch")).toHaveCount(0);

  await linkDiscord(page);
  const own = page.getByRole("switch", { name: "내 회고의 댓글" });
  await expect(own).toBeChecked();
  try {
    await own.click();
    await expect(own).not.toBeChecked();
    await page.reload();
    await expect(
      page.getByRole("switch", { name: "내 회고의 댓글" }),
    ).not.toBeChecked();
  } finally {
    // 다른 검사가 켜진 값을 기대하므로 되돌린다
    const back = page.getByRole("switch", { name: "내 회고의 댓글" });
    if (!(await back.isChecked())) await back.click();
    await expect(back).toBeChecked();
  }

  await checkScreen("알림 설정");

  // 사진 바꾸기: 고른 사진은 PaperDialog 안에서 자르고, 취소하면 닫힌다
  await page.locator('input[type="file"]').setInputFiles({
    name: "face.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  const crop = page.getByRole("dialog", { name: "프로필 사진 편집" });
  await expect(crop).toBeVisible();
  await crop.getByRole("button", { name: "취소" }).click();
  await expect(crop).toBeHidden();

  await page
    .getByRole("region", { name: "설정" })
    .getByRole("button", { name: "로그아웃" })
    .click();
  await expect(
    page.getByRole("button", { name: "서연", exact: true }),
  ).toBeVisible();
});

test("F24 감정 얼굴에 호버하거나 키보드로 이동하면 연결된 글의 제목이 보인다", async ({
  page,
  checkScreen,
}, info) => {
  const face = page.getByRole("link", { name: "2026년 12월 회고 열기" });
  const title = face.getByText("11월 회고: 읽은 책 정리", { exact: true });
  await expect(face).toBeVisible();
  await expect(title).toBeHidden();

  if (info.project.name === "1280px") {
    await face.hover();
    await expect(title).toBeVisible();
    await checkScreen("감정 줄 제목");
    await page.getByRole("heading", { name: "서연" }).hover();
    await expect(title).toBeHidden();
  }

  await page.keyboard.press("Tab");
  await face.focus();
  await expect(title).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/2026/12/${ARTICLE}`);
});

test("G16 1280px에서는 받은 댓글과 숫자 카드의 윗선이 맞고, 390px에서는 최근 글 다음에 받은 댓글과 설정이 보인다", async ({
  page,
  checkScreen,
}, info) => {
  const firstStat = page.getByTestId("profile-stat").first();
  await expect(firstStat).toBeVisible();
  const statTop = (await firstStat.boundingBox())!.y;
  const mood = (await page
    .getByRole("region", { name: "감정 줄" })
    .boundingBox())!;
  const settings = (await page
    .getByRole("region", { name: "설정" })
    .boundingBox())!;
  const receivedRegion = page.getByRole("region", { name: "받은 댓글" });
  await expect(receivedRegion.getByRole("link")).toHaveCount(1);
  const received = (await receivedRegion.boundingBox())!;
  const recent = (await page
    .getByRole("region", { name: "최근 글" })
    .boundingBox())!;
  expect(settings.y).toBeGreaterThanOrEqual(received.y + received.height);
  if (info.project.name === "1280px") {
    expect(received.y).toBeCloseTo(statTop);
    expect(received.x).toBeGreaterThanOrEqual(mood.x + mood.width);
    expect(settings.x).toBeCloseTo(received.x);
  } else {
    expect(recent.y).toBeGreaterThanOrEqual(mood.y + mood.height);
    expect(received.y).toBeGreaterThanOrEqual(recent.y + recent.height);
  }
  const cells = page.getByTestId("mood-cell");
  await expect(cells).toHaveCount(12);
  const first = (await cells.first().boundingBox())!;
  let right = first.x;
  for (const cell of await cells.all()) {
    const box = (await cell.boundingBox())!;
    expect(box.y).toBeCloseTo(first.y);
    expect(box.x).toBeGreaterThanOrEqual(right);
    right = box.x + box.width;
  }
  expect(right).toBeLessThanOrEqual(mood.x + mood.width);
  await checkScreen("프로필 배치");
});

test("F35 프로필 받은 댓글에 내 글에 달린 다른 사람의 댓글이 보이고, 누르면 그 댓글 자리로 간다", async ({
  page,
  checkScreen,
}) => {
  // 시드: 서연의 글에 관리자가 단 댓글 1개
  const received = page.getByRole("region", { name: "받은 댓글" });
  const rows = received.getByRole("link");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("관리자");
  await expect(rows.first()).toContainText("11월 회고: 읽은 책 정리");
  await expect(rows.first()).toContainText("저도 그 책 읽다 멈췄는데");
  await checkScreen("프로필 받은 댓글");

  await rows.first().click();
  await expect(page).toHaveURL(
    new RegExp(
      `/2026/12/${ARTICLE}#comment-00000000-0000-4000-c000-000000000003$`,
    ),
  );
  await expect(
    page.locator("#comment-00000000-0000-4000-c000-000000000003"),
  ).toBeVisible();
});
