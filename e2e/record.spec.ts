import { randomUUID } from "node:crypto";
import { expect, test } from "./screen";

// 시드: 10월 회고 2편(11월 모임), 11월 회고 2편(12월 모임). 오늘은 12월 2일이라 12월 12일 모임이 다가온다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/dev/record");
  await page.getByRole("button", { name: "서연", exact: true }).click();
});

const december = "/dev/record/2026/12";
const november = "/dev/record/2026/11";
const articleId = (number: number) =>
  `00000000-0000-4000-b000-00000000000${number}`;

test("F4 카드·이전·다음·닫기와 직접 방문은 글 주소를 따른다", async ({
  page,
  checkScreen,
}) => {
  await page.getByRole("button", { name: "이전 달" }).click();
  await page.getByRole("button", { name: "다음 달" }).click();
  const cards = page.getByTestId("record-card");
  const reader = page.getByRole("article", { name: "회고 읽기" });
  const heading = reader.getByRole("heading", { level: 1 });
  await cards.first().getByText("11월 회고: 읽은 책 정리").click();
  await expect(page).toHaveURL(`${december}/${articleId(4)}`);
  await expect(heading).toHaveText("11월 회고: 읽은 책 정리");
  await expect(
    reader.getByText("복제 지연 챕터가 제일 재밌었다."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /이전 글/ })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "반응 추가" }).first(),
  ).toBeVisible();
  await checkScreen("ok");

  await page.keyboard.press("ArrowRight");
  await expect(heading).toHaveText("11월 회고: 배포까지 갔다");
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  await expect(page.getByRole("button", { name: /다음 글/ })).toBeDisabled();
  const draft = page.getByPlaceholder("한마디 남기…");
  await draft.focus();
  await draft.press("ArrowLeft");
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  await page.getByRole("button", { name: /이전 글/ }).click();
  await expect(heading).toHaveText("11월 회고: 읽은 책 정리");
  await page.goBack();
  await expect(page).toHaveURL(december);
  await expect(cards).toHaveCount(2);

  await page.goto(`${november}/${articleId(3)}`);
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  await expect(heading).toHaveText("11월 회고: 배포까지 갔다");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(december);
  await expect(cards).toHaveCount(2);
  await page.goto(`${december}/${articleId(3)}`);
  await expect(heading).toHaveText("11월 회고: 배포까지 갔다");
  await page.getByRole("link", { name: "닫기" }).click();
  await expect(page).toHaveURL(december);
  await page.goto(`${november}/missing`);
  await expect(cards).toHaveCount(2);
  await expect(reader).toHaveCount(0);
  await expect(cards.first()).toContainText("10월 회고: 이직 준비 한 달");
});

test("F5 실패한 글은 미리보기 안내와 원문 카드를 보여 주고 댓글을 받는다", async ({
  page,
  checkScreen,
}) => {
  await page.getByRole("button", { name: "이전 달" }).click();
  const card = page
    .getByTestId("record-card")
    .filter({ hasText: "사이드 프로젝트를 다시 시작했다" });
  await expect(card).toContainText("미리보기가 없는 글이에요.");
  await card.getByRole("heading").click();
  await expect(page.getByRole("link", { name: /원문 열기/ })).toBeVisible();
  await checkScreen("failed");
  const comment = "원문을 읽었어요 " + randomUUID().slice(0, 8);
  await page.getByPlaceholder("한마디 남기…").fill(comment);
  await page.getByRole("button", { name: "남기기" }).click();
  const row = page.getByRole("listitem").filter({ hasText: comment });
  try {
    await expect(row).toBeVisible();
  } finally {
    await row.getByRole("button", { name: "삭제" }).click();
    await expect(row).toHaveCount(0);
  }
});

test("F6 출처 칩과 원문 열기는 원문을 별도 탭으로 연다", async ({
  page,
  checkScreen,
}) => {
  await page.getByRole("button", { name: "이전 달" }).click();
  const original = "https://example.com/checkin/degraded";
  const chip = page.getByRole("link", { name: /원문 새 탭/ }).first();
  await expect(chip).toHaveAttribute("href", original);
  await expect(chip).toHaveAttribute("target", "_blank");
  await expect(chip).toHaveAttribute("rel", "noopener noreferrer");
  await page
    .context()
    .route(original, (route) => route.fulfill({ body: "원문" }));
  const [popup] = await Promise.all([page.waitForEvent("popup"), chip.click()]);
  await expect(popup).toHaveURL(original);
  await popup.close();
  await expect(page).toHaveURL(november);

  await page.goto(`${november}/${articleId(2)}`);
  await expect(page.getByText("본문을 일부만 가져왔어요.")).toBeVisible();
  const link = page.getByRole("link", { name: /원문 열기/ });
  await expect(link).toHaveAttribute("href", original);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const [readerPopup] = await Promise.all([
    page.waitForEvent("popup"),
    link.click(),
  ]);
  await expect(readerPopup).toHaveURL(original);
  await readerPopup.close();
  await expect(page).toHaveURL(`${november}/${articleId(2)}`);
  await checkScreen("degraded");

  await page.goto(`${november}/${articleId(1)}`);
  await expect(link).toHaveAttribute(
    "href",
    "https://example.com/checkin/failed",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});

test("F10 /dev/record는 이번 모임 달을 열고 달력으로 다른 모임 달에 간다", async ({
  page,
  checkScreen,
}) => {
  const cards = page.getByTestId("record-card");
  await expect(
    page.getByRole("heading", { name: "11월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(2);
  // 다가오는 모임 달: D-day, 글 추가, 초대 카드
  await expect(page.getByText("D-10", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /\+ 내 회고 올리기/ }),
  ).toBeVisible();
  await expect(page.getByText("이달의 공통 질문")).toBeVisible();
  await checkScreen("다가오는 모임 달");

  // G1 배너 얼굴 ↔ 카드가 서로 강조한다
  const face = page.getByTestId("banner-face").first();
  await face.hover();
  await expect(page.locator('[data-highlighted="true"]')).toHaveCount(1);
  await cards.nth(1).hover();
  await expect(page.locator('[data-up="true"]')).toHaveCount(1);

  await page.getByRole("button", { name: "이전 달" }).click();
  await expect(
    page.getByRole("heading", { name: "10월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(2);
  await expect(page.getByText("10월 회고: 이직 준비 한 달")).toBeVisible();
  await expect(page.getByText("2명이 썼어요")).toBeVisible();
  await expect(page.getByText(/^D-\d+$/)).toHaveCount(0);
  await expect(page.getByText("이달의 공통 질문")).toHaveCount(0);
  await checkScreen("지난 모임 달");

  await page.getByRole("button", { name: "다음 달" }).click();
  await page.getByRole("button", { name: "다음 달" }).click();
  await expect(
    page.getByRole("heading", { name: "12월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole("button", { name: "다음 달" })).toBeDisabled();
});
