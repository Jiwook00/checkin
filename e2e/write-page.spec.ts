// F26 글 쓰기 화면 (docs/acceptance.md, #232)
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

// 글꼴·크기·줄 간격이 같은지 비교할 계산된 스타일
const bodyStyle = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
        color: style.color,
        marginTop: style.marginTop,
        marginBottom: style.marginBottom,
      };
    });

test("F26 직접 쓰기로 저장한 글이 기록의 그 모임 달 카드로 보이고, 쓰는 본문과 읽는 본문의 글꼴·크기·줄 간격이 같다", async ({
  page,
  checkScreen,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  const title = `F26 글 쓰기 ${randomUUID().slice(0, 8)}`;
  let auth: Record<string, string> | undefined;
  let table = "";
  page.on("request", (request) => {
    if (auth || !/\/rest\/v1\/checkin_retrospectives/.test(request.url()))
      return;
    table = new URL(request.url()).origin + "/rest/v1/checkin_retrospectives";
    void request.allHeaders().then((headers) => {
      auth = {
        apikey: headers.apikey ?? "",
        authorization: headers.authorization ?? "",
      };
    });
  });

  await page.goto("/");
  const loaded = page.waitForResponse(/\/rest\/v1\/checkin_retrospectives/);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await loaded;
  try {
    await page.goto("/write");

    // V34 머리에 모임 달과 회차가 보이고, 회차는 최근 세 회차다
    await expect(
      page.getByRole("heading", { name: "12월 모임에 올리는 11월 회고" }),
    ).toBeVisible();
    const session = page.getByRole("combobox", { name: "회차" });
    await expect(session).toHaveValue("2026-11");
    await expect(session.locator("option")).toHaveText([
      "11월 회고",
      "10월 회고",
      "9월 회고",
    ]);

    await page.getByPlaceholder("제목을 입력하세요").fill(title);
    const editor = page.locator(".tiptap");
    await editor.click();
    await page.keyboard.type("쓰는 화면의 첫 문단이에요");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "H2", exact: true }).click();
    await page.keyboard.type("쓰는 화면의 소제목");
    await page.keyboard.press("Enter");
    await page.keyboard.type("소제목 아래 문단이에요");
    await expect(editor.locator("h2")).toHaveText("쓰는 화면의 소제목");

    const written = {
      p: await bodyStyle(page, ".tiptap p"),
      h2: await bodyStyle(page, ".tiptap h2"),
    };
    await checkScreen("글 쓰기 화면", false);

    await page.getByRole("button", { name: "저장", exact: true }).click();
    await page.getByRole("button", { name: "완료", exact: true }).click();
    await expect(page).toHaveURL("/");

    // 12월 모임 달 기록에 카드로 보이고, 열면 읽기 본문이 쓰는 본문과 같은 모양이다
    await page.goto("/2026/12");
    const card = page.getByTestId("record-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await card.getByRole("link", { name: title }).click();
    await expect(page.getByLabel("회고 읽기")).toContainText(
      "소제목 아래 문단이에요",
    );
    const read = {
      p: await bodyStyle(page, '[aria-label="회고 읽기"] .prose p'),
      h2: await bodyStyle(page, '[aria-label="회고 읽기"] .prose h2'),
    };
    expect(written.p).toEqual(read.p);
    expect(written.h2).toEqual(read.h2);
  } finally {
    if (auth)
      await page.request.delete(
        `${table}?title=eq.${encodeURIComponent(title)}`,
        {
          headers: auth,
        },
      );
  }
});
