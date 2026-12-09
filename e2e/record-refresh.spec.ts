import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

const endpoint = "**/functions/v1/parse-content";
const articleId = "00000000-0000-4000-b000-000000000004";
const articlePath = `/2026/12/${articleId}`;
const title = "11월 회고: 읽은 책 정리";
const previousBody = "복제 지연 챕터가 제일 재밌었다.";
const refreshButton = (page: Page) =>
  page.getByRole("button", { name: "원문 다시 가져오기" });
const reader = (page: Page) => page.getByRole("article", { name: "회고 읽기" });
const status = (page: Page) => reader(page).getByRole("status");

async function signIn(page: Page, path: string, nickname = "서연") {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto(path);
  await page.getByRole("button", { name: nickname, exact: true }).click();
  await expect(page).toHaveURL(path);
}

test("F19 관리자도 다른 사람의 링크 글을 다시 가져올 수 없다", async ({
  page,
}) => {
  await signIn(page, articlePath, "관리자");
  await expect(
    reader(page).getByRole("heading", { name: title }),
  ).toBeVisible();
  await expect(refreshButton(page)).toHaveCount(0);
});

test("F20 키보드로 원문을 다시 가져오고, 본문과 미리보기만 바로 바꾼다", async ({
  page,
  checkScreen,
}) => {
  await page.route("**/rest/v1/checkin_reactions?*", (route) =>
    route.fulfill({
      json: [
        {
          target_type: "retrospective",
          target_id: articleId,
          member_id: "00000000-0000-4000-a000-000000000001",
          emoji: "👏",
          checkin_members: { nickname: "관리자" },
        },
      ],
    }),
  );
  await signIn(page, articlePath);
  const button = refreshButton(page);
  const draft = page.getByPlaceholder("한마디 남기…");
  const comment = reader(page).getByText(
    "저도 그 책 읽다 멈췄는데 같이 읽어요.",
  );
  const reaction = reader(page).getByRole("button", { name: "👏 1" });
  await expect(comment).toBeVisible();
  await expect(reaction).toBeVisible();
  await draft.fill("작성 중인 댓글");
  const newContent = "원문에서 새로 가져온 본문이에요.";
  const done = Promise.withResolvers<void>();
  let attempts = 0;
  await page.route(endpoint, async (route) => {
    attempts++;
    expect(route.request().postDataJSON()).toEqual({ article_id: articleId });
    await done.promise;
    await route.fulfill({
      json: {
        success: true,
        data: {
          id: articleId,
          updated_at: "2026-12-02T00:01:00Z",
          parse_status: "ok",
          content_html: null,
          content_markdown: newContent,
        },
      },
    });
  });

  await expect(button).toBeVisible();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(status(page)).toHaveText("원문을 다시 가져오는 중이에요.");
  await expect(button).toBeDisabled();
  await expect(
    reader(page).getByRole("button", { name: "글 수정" }),
  ).toBeDisabled();
  await expect(
    reader(page).getByRole("button", { name: "글 삭제" }),
  ).toBeDisabled();
  await expect(reader(page).getByText(previousBody)).toBeVisible();
  await page.keyboard.press("Enter");
  await checkScreen("원문-다시-가져오는-중", false);
  done.resolve();

  await expect(status(page)).toHaveText("원문을 다시 가져왔어요.");
  await expect(reader(page).getByText(newContent)).toBeVisible();
  await expect(reader(page).getByText("서연", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(articlePath);
  await expect(comment).toBeVisible();
  await expect(reaction).toBeVisible();
  await expect(draft).toHaveValue("작성 중인 댓글");
  expect(attempts).toBe(1);
  await checkScreen("원문-다시-가져오기-성공", false);
  await page.getByRole("link", { name: "닫기" }).click();
  await expect(
    page.getByTestId("record-card").filter({ hasText: title }),
  ).toContainText(newContent);
});

test("F20 추출 품질이 낮으면 기존 본문과 댓글을 두고 원문 확인 방법을 안내한다", async ({
  page,
  checkScreen,
}) => {
  await signIn(page, articlePath);
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: {
        success: false,
        error_code: "LOW_QUALITY",
        message: "원문을 제대로 읽지 못해 기존 본문을 그대로 뒀어요",
        retryable: false,
        article_id: articleId,
      },
    }),
  );

  await refreshButton(page).click();
  await expect(status(page)).toContainText(/기존 본문.*원문을 확인한 뒤/);
  await expect(reader(page).getByText(previousBody)).toBeVisible();
  await expect(
    reader(page).getByText("저도 그 책 읽다 멈췄는데 같이 읽어요."),
  ).toBeVisible();
  await expect(refreshButton(page)).toBeEnabled();
  await expect(page).toHaveURL(articlePath);
  await checkScreen("원문-다시-가져오기-실패", false);
});

test("F20 충돌과 네트워크 오류 뒤 다시 시도할 수 있고 다른 글로 결과가 넘어가지 않는다", async ({
  page,
}) => {
  await signIn(page, articlePath);
  const done = Promise.withResolvers<void>();
  let attempts = 0;
  await page.route(endpoint, async (route) => {
    attempts++;
    if (attempts === 1) {
      await route.abort("internetdisconnected");
      return;
    }
    await done.promise;
    await route.fulfill({
      status: 409,
      json: {
        success: false,
        error_code: "CONFLICT",
        message: "그사이 글이 바뀌어서 반영하지 않았어요. 다시 시도해 주세요",
        retryable: true,
        article_id: articleId,
      },
    });
  });

  await refreshButton(page).click();
  await expect(status(page)).toContainText(/연결.*다시 시도/);
  await expect(reader(page).getByText(previousBody)).toBeVisible();
  await refreshButton(page).click();
  await expect(status(page)).toHaveText("원문을 다시 가져오는 중이에요.");
  const response = page.waitForResponse(
    (response) => response.status() === 409,
  );
  await page.getByRole("button", { name: /다음 글/ }).click();
  await expect(
    reader(page).getByRole("heading", { name: /배포까지 갔다/ }),
  ).toBeVisible();
  done.resolve();
  await response;
  await expect(reader(page).getByText(/그사이 글이/)).toHaveCount(0);
  await page.getByRole("button", { name: /이전 글/ }).click();
  await expect(status(page)).toContainText(/그사이 글이.*다시 시도/);
  await expect(reader(page).getByText(previousBody)).toBeVisible();
  await expect(refreshButton(page)).toBeEnabled();
});
