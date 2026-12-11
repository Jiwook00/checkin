// P11~P12 화면별 코드 나누기 (docs/acceptance.md, #280)
import { expect, mockReleases, test } from "./screen";

// 개발 서버는 조각 대신 모듈을 하나씩 준다. 글쓰기 편집기(Tiptap)와 글 읽기(react-markdown) 모듈 주소로 본다
const TIPTAP = /@tiptap|prosemirror/i;

test("P11 기록 첫 화면에서는 글쓰기 편집기 코드를 받지 않고, 글쓰기를 열 때 받는다", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));

  await page.goto("/");
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(page.getByTestId("month-banner")).toBeVisible();
  await expect(page.getByTestId("record-card").first()).toBeVisible();
  // 놀고 있을 때 받는 미리 받기까지 지나가도 글쓰기 편집기는 받지 않는다
  await page.waitForLoadState("networkidle");
  expect(requested.filter((url) => TIPTAP.test(url))).toEqual([]);

  await page.goto("/write");
  await expect(page.locator(".ProseMirror")).toBeVisible();
  expect(requested.some((url) => TIPTAP.test(url))).toBe(true);
});

test("P12 메뉴에 올리면 그 화면의 코드를 먼저 받고, 눌러서 열면 화면이 뜬다", async ({
  page,
  viewport,
}) => {
  test.skip(
    (viewport?.width ?? 0) < 768,
    "마우스를 올리는 동작은 넓은 화면의 메뉴 줄 기준",
  );
  await mockReleases(page);
  // 놀고 있을 때 몰래 받는 것을 꺼서 메뉴에 올린 효과만 본다
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    }),
  );
  const isUpdatesCode = (url: string) => /\/UpdatesPage\.tsx/.test(url);
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));

  await page.goto("/");
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(page.getByTestId("month-banner")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(requested.some(isUpdatesCode)).toBe(false);

  const updates = page.getByRole("link", { name: "업데이트" });
  await updates.hover();
  await expect.poll(() => requested.some(isUpdatesCode)).toBe(true);
  await updates.click();
  await expect(page).toHaveURL("/updates");
  await expect(page.getByRole("heading", { name: /업데이트/ })).toBeVisible();
});
