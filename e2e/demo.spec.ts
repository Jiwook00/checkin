import type { Page } from "@playwright/test";
import { expect, mockReleases, test } from "./screen";

async function openMenu(page: Page) {
  const menu = page.getByRole("button", { name: "메뉴 열기" });
  if (await menu.isVisible()) {
    await menu.click();
    return page.getByRole("dialog", { name: "탭 메뉴" });
  }
  return page.getByRole("navigation");
}

test("D2 D5 둘러보기에서 Supabase 요청 없이 기록·일정·업데이트·프로필을 읽는다", async ({
  page,
  checkScreen,
}) => {
  const requests = supabaseRequests(page);
  await mockReleases(page);
  await page.goto("/demo");
  const firstCard = page.getByTestId("record-card").first();
  await expect(firstCard).toBeVisible();
  await expect(page.getByTestId("month-banner")).toContainText("2026년");
  await checkScreen("demo-record");

  const menu = await openMenu(page);
  for (const name of ["사진첩", "관리", "글쓰기"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await menu.getByRole("link", { name: "일정", exact: true }).click();
  await expect(page).toHaveURL("/demo/vote");
  await expect(page.getByText("4/5명 투표")).toBeVisible();
  await checkScreen("demo-vote");

  await (await openMenu(page)).getByRole("link", { name: "업데이트" }).click();
  await expect(page).toHaveURL("/demo/updates");
  await expect(page.getByRole("heading", { name: "v1.0.0" })).toBeVisible();
  await checkScreen("demo-updates");

  await (await openMenu(page)).getByRole("link", { name: "프로필" }).click();
  await expect(page).toHaveURL("/demo/profile");
  await expect(page.getByRole("heading", { name: "도토리" })).toBeVisible();
  const received = page.locator("a[href*='#comment-']");
  await expect(received).toHaveCount(3);
  await checkScreen("demo-profile");

  await received.first().click();
  await expect(page).toHaveURL(/\/demo\/202[67]\/\d{2}\/[\w-]+#comment-/);
  await expect(page.getByRole("article", { name: "회고 읽기" })).toBeVisible();
  const commentId = new URL(page.url()).hash.slice(1);
  await expect(page.locator(`[id="${commentId}"]`)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("D5 둘러보기 연도 보기는 2026년 2월부터 기록을 보여 준다", async ({
  page,
}) => {
  await page.goto("/demo/2026");
  await expect(
    page.getByRole("link", { name: "2027", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "2025", exact: true }),
  ).toHaveCount(0);
  const months = page.getByTestId("year-month");
  await expect(
    months.and(page.locator('[data-month="2026-01"]')),
  ).toHaveAttribute("data-status", "before-records");
  await expect(
    months.and(page.locator('[data-month="2026-02"]')),
  ).toHaveAttribute("data-status", "past-confirmed");
});

test("D9 둘러보기에서 사진첩·글쓰기·관리 주소는 첫 화면으로 돌아간다", async ({
  page,
}) => {
  for (const path of [
    "/photos",
    "/write",
    "/write/example",
    "/admin",
    "/admin/reminders",
  ]) {
    await page.goto(`/demo${path}`);
    await expect(page).toHaveURL("/demo", { timeout: 3000 });
  }
});

const memberOnlyTitle = "멤버만 쓸 수 있어요";

function supabaseRequests(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).host === "127.0.0.1:54321")
      requests.push(request.url());
  });
  return requests;
}

async function dismissGuard(page: Page) {
  const dialog = page.getByRole("dialog", { name: memberOnlyTitle });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "계속 둘러보기" }).click();
  await expect(dialog).toBeHidden();
}

test("D6 둘러보기에서 배너와 카드의 글 추가를 막는다", async ({
  page,
  checkScreen,
}) => {
  const requests = supabaseRequests(page);
  await page.goto("/demo/2027/02");

  const bannerAdd = page.getByRole("button", { name: "+ 글 추가" });
  await bannerAdd.click();
  const dialog = page.getByRole("dialog", { name: memberOnlyTitle });
  await expect(dialog).toBeVisible({ timeout: 2000 });
  await expect(
    dialog.getByRole("link", { name: "로그인 화면으로" }),
  ).toHaveAttribute("href", "/");
  await checkScreen("demo-member-only-dialog", false);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(bannerAdd).toBeFocused();

  await page.getByRole("button", { name: /내 회고 올리기/ }).click();
  await dismissGuard(page);
  expect(requests).toEqual([]);
});

test("D6 둘러보기에서 글 수정·삭제·다시 가져오기와 댓글·반응을 막는다", async ({
  page,
}) => {
  const requests = supabaseRequests(page);
  const nativeDialogs: string[] = [];
  page.on("dialog", (dialog) => {
    nativeDialogs.push(dialog.message());
    void dialog.dismiss();
  });

  // 도토리의 연간 회고와 도토리 댓글이 달린 2월 회고를 연다.
  await page.goto(`/demo/articles/00000000-0000-4000-b000-000000000042`);
  for (const name of ["글 수정", "글 삭제", "원문 다시 가져오기"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await dismissGuard(page);
  }
  expect(nativeDialogs).toEqual([]);

  await page.goto(`/demo/articles/00000000-0000-4000-b000-000000000001`);
  const field = page.getByRole("textbox", { name: "댓글 쓰기" });
  await field.click();
  await dismissGuard(page);
  await field.press("Enter");
  const dialog = page.getByRole("dialog", { name: memberOnlyTitle });
  await expect(dialog).toBeVisible();
  const articleUrl = page.url();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(articleUrl);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await page.getByRole("button", { name: "남기기" }).click();
  await dismissGuard(page);

  const comment = page.locator(
    `[id="comment-00000000-0000-4000-c000-000000000024"]`,
  );
  await comment.getByRole("button", { name: "삭제", exact: true }).click();
  await dismissGuard(page);
  await expect(comment).toBeVisible();

  await page.getByRole("button", { name: "반응 추가" }).first().click();
  await dismissGuard(page);
  await page.getByRole("button", { name: /^👍/ }).first().click();
  await dismissGuard(page);
  await comment.getByRole("button", { name: "반응 추가" }).click();
  await dismissGuard(page);
  expect(requests).toEqual([]);
});

test("D6 둘러보기에서 투표 저장과 참여 불가 응답을 막는다", async ({
  page,
}, info) => {
  const requests = supabaseRequests(page);
  await page.goto("/demo/vote");
  await page.getByRole("button", { name: "이번엔 못 가요" }).click();
  await dismissGuard(page);

  await page.locator(`button[data-date="2027-02-18"]`).click();
  await page.getByRole("button", { name: "21:00", exact: true }).click();
  if (info.project.name === "390px")
    await page.getByRole("button", { name: "완료", exact: true }).click();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await dismissGuard(page);
  await expect(page.getByText("저장됐어요")).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("D6 둘러보기에서 프로필 사진과 알림 변경을 막고 나가기는 전체 페이지를 이동한다", async ({
  page,
}) => {
  const requests = supabaseRequests(page);
  await page.goto("/demo/profile");
  await page.getByRole("button", { name: "바꾸기" }).click();
  await dismissGuard(page);
  for (const toggle of await page.getByRole("switch").all()) {
    await toggle.click();
    await dismissGuard(page);
    await expect(toggle).toHaveAttribute("aria-checked", "false");
  }
  await expect(page.getByRole("switch")).toHaveCount(2);
  expect(requests).toEqual([]);
  const loaded = page.waitForRequest((request) =>
    request.isNavigationRequest(),
  );
  await page.getByRole("link", { name: "나가기" }).click();
  expect(new URL((await loaded).url()).pathname).toBe("/");
  await expect(
    page.getByRole("button", { name: "Google로 로그인" }),
  ).toBeVisible();
});
