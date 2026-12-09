import { randomUUID } from "node:crypto";
import { expect, goToDecember, test } from "./screen";

test.beforeEach(async ({ page, checkScreen }) => {
  // 회고 목록의 회차를 시드의 2026-11 회고가 모이는 12월 모임으로 맞춘다.
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  const account = page.getByRole("button", { name: "서연", exact: true });
  await expect(account).toBeVisible();
  await checkScreen("로그인");
  await account.click();
  await goToDecember(page);
});

const title = "11월 회고: 배포까지 갔다";

test("F1 로그인 → 글 목록 → 글 상세 → 댓글 작성", async ({
  page,
  checkScreen,
}) => {
  const post = page.getByRole("link", { name: title, exact: true });
  await expect(post).toBeVisible();
  await checkScreen("글 목록");
  await post.click();
  await expect(page).toHaveURL(/\/2026\/12\/[^/]+$/);
  const input = page.getByPlaceholder("한마디 남기…");
  await expect(input).toBeVisible();
  await expect(
    page.getByText("배포 축하해요!", { exact: false }),
  ).toBeVisible();
  await checkScreen("글 상세");
  const comment = "다음 회고도 기대할게요! " + randomUUID().slice(0, 8);
  await input.fill(comment);
  await page.getByRole("button", { name: "남기기" }).click();
  await expect(page.getByText(comment, { exact: true })).toBeVisible();
  try {
    await checkScreen("댓글 작성");
  } finally {
    const row = page.getByRole("listitem").filter({ hasText: comment });
    await row.getByRole("button", { name: "삭제" }).click();
    await expect(row).toHaveCount(0);
  }
});

test("F2 일정 투표 → 평일 날짜 선택 → 득표 현황", async ({
  page,
  checkScreen,
}) => {
  await expect(
    page.getByRole("heading", { name: "11월을 돌아보는 날" }),
  ).toBeVisible();
  const menu = page.getByRole("button", { name: "메뉴 열기" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "일정", exact: true }).click();
  const day = page.getByRole("button", { name: /^9\s+\d+명$/ });
  await expect(day).toBeVisible();
  // V9 서연은 관리자가 아니라서 삭제 버튼이 없다
  await expect(
    page.getByRole("button", { name: "삭제", exact: true }),
  ).toHaveCount(0);
  await checkScreen("일정 투표");
  await day.click();
  await page.getByRole("button", { name: "21:00", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "21:00", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await checkScreen("날짜 선택");
  const done = page.getByRole("button", { name: "완료", exact: true });
  if (await done.isVisible()) await done.click();
  await page.getByRole("button", { name: "현황 보기" }).click();
  await expect(page.getByRole("heading", { name: "득표 현황" })).toBeVisible();
  await expect(page.getByText("12월 9일 (수) 21:00")).toBeVisible();
  await checkScreen("득표 현황");
});
