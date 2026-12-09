import { expect, test, type Page } from "@playwright/test";

const articleId = "00000000-0000-4000-b000-000000000003";
const readPath = `/2026/12/${articleId}`;

const rest = (table: string) => `**/rest/v1/checkin_${table}*`;
const failed = { status: 400, json: { message: "테스트 요청 실패" } };

async function login(page: Page, path: string, name = "민지") {
  await page.goto(path);
  await page.getByRole("button", { name, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
});

test.afterEach(async ({ page }, info) => {
  if (info.status !== "passed") return;
  const alert = page.getByRole("alert").first();
  if (await alert.isVisible()) await alert.scrollIntoViewIfNeeded();
  const path = info.outputPath("error.png");
  await page.screenshot({ path });
  await info.attach("오류 화면", { path, contentType: "image/png" });
});

const reads = [
  {
    name: "댓글",
    url: rest("comments"),
    path: readPath,
    message: "댓글을 불러오지 못했어요.",
    empty: "첫 댓글을 남겨보세요.",
  },
  {
    name: "반응",
    url: rest("reactions"),
    path: readPath,
    message: "반응을 불러오지 못했어요.",
  },
];
for (const { name, url, path, message, empty } of reads) {
  test(`#169 ${name} 조회 오류가 보인다`, async ({ page }) => {
    await page.route(url, (route) => route.fulfill(failed));
    await login(page, path);
    await expect(page.getByRole("alert")).toHaveText(message);
    if (empty)
      await expect(page.getByText(empty, { exact: true })).toHaveCount(0);
  });
}

test("#169 공지 내리기 실패가 보이고 본문은 그대로 남는다", async ({
  page,
}) => {
  await page.route(rest("announcements"), (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill(failed)
      : route.fallback(),
  );
  await login(page, "/admin/announcements", "관리자");
  const drop = page.getByRole("button", { name: "공지 내리기" });
  const content = page.getByRole("textbox", { name: "공지 내용" });
  await expect(drop).toBeVisible();
  const existing = await content.inputValue();
  await drop.click();
  await expect(page.getByRole("alert")).toContainText(
    "공지를 변경하지 못했어요.",
  );
  await expect(content).toHaveValue(existing);
});

for (const { name, response } of [
  { name: "DB 오류", response: failed },
  { name: "삭제한 행이 없음", response: { status: 200, json: [] } },
]) {
  test(`#169 글 삭제 실패가 보인다 (${name})`, async ({ page }) => {
    await page.route(rest("retrospectives"), (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill(response)
        : route.fallback(),
    );
    page.on("dialog", (dialog) => void dialog.accept());
    await login(page, readPath);
    await page.getByRole("button", { name: "글 삭제" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "글을 삭제하지 못했어요.",
    );
    await expect(page).toHaveURL(readPath);
  });
}

test("#169 댓글 저장 실패가 보이고 입력이 남는다", async ({ page }) => {
  await page.route(rest("comments"), (route) =>
    route.request().method() === "POST"
      ? route.fulfill(failed)
      : route.fallback(),
  );
  await login(page, readPath);
  const draft = page.getByPlaceholder("한마디 남기…");
  await draft.fill("댓글 초안");
  await page.getByRole("button", { name: "남기기" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "댓글을 남기지 못했어요. 다시 시도해 주세요.",
  );
  await expect(draft).toHaveValue("댓글 초안");
});

test("#169 댓글 삭제 실패가 보이고 댓글이 남는다", async ({ page }) => {
  await page.route(rest("comments"), (route) =>
    route.request().method() === "DELETE"
      ? route.fulfill(failed)
      : route.fallback(),
  );
  await login(page, readPath);
  const comment = page
    .getByRole("listitem")
    .filter({ hasText: "로그인 버튼이 안 보인다는 거였어요 ㅎㅎ" });
  await comment.getByRole("button", { name: "삭제" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "댓글을 삭제하지 못했어요. 다시 시도해 주세요.",
  );
  await expect(comment).toBeVisible();
});

for (const [user, method] of [
  ["민지", "POST"],
  ["준호", "DELETE"],
] as const) {
  test(`#169 반응 변경 실패가 보인다 (${method})`, async ({ page }) => {
    await page.route(rest("reactions"), (route) =>
      route.request().method() === method
        ? route.fulfill(failed)
        : route.fallback(),
    );
    await login(page, readPath, user);
    const applause = page.getByRole("button", { name: "👏 2" });
    await applause.click();
    await expect(page.getByRole("alert")).toHaveText(
      "반응을 변경하지 못했어요. 다시 시도해 주세요.",
    );
    await expect(applause).toBeVisible();
  });
}

test("#169 글은 등록됐지만 이미지 치환 저장이 실패하면 안내가 나온다", async ({
  page,
}) => {
  const original = "https://example.com/original.png";
  await page.route("**/functions/v1/parse-content", (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          id: articleId,
          updated_at: null,
          content_html: `<img src="${original}">`,
          content_markdown: `![이미지](${original})`,
        },
        image_urls: [original],
      },
    }),
  );
  await page.route("**/functions/v1/upload-image", (route) =>
    route.fulfill({
      json: {
        success: true,
        original_url: original,
        storage_url: "https://example.com/stored.png",
      },
    }),
  );
  await page.route(rest("retrospectives"), (route) =>
    route.request().method() === "PATCH" &&
    route.request().postData()?.includes("content_html")
      ? route.fulfill(failed)
      : route.fallback(),
  );
  await login(page, "/2026/12");
  await page.getByRole("button", { name: "+ 글 추가", exact: true }).click();
  await page.getByRole("button", { name: /링크로 등록/ }).click();
  await page
    .getByPlaceholder(/https:\/\/notion.so/)
    .fill("https://example.com/checkin");
  await page.getByRole("button", { name: "등록", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "글은 등록했지만 이미지 변경을 저장하지 못했어요.",
  );
  await expect(
    page.getByRole("button", { name: "완료", exact: true }),
  ).toBeEnabled();
});
