// F29 글 추가 모달: 링크로 등록 (docs/acceptance.md, #233)
import type { Page, Route } from "@playwright/test";
import { expect, goToDecember, test } from "./screen";

const SEOYEON = "00000000-0000-4000-a000-000000000004";
const ENDPOINT = "**/functions/v1/parse-content";
const LINK = "https://example.com/checkin/f26";
// 종이 부품으로 바꾸면서 없어져야 하는 옛 토큰
const OLD_TOKENS =
  /\b(?:bg-canvas|border-hairline|bg-surface-\w+|text-body|text-muted|text-ink|border-ink|bg-primary|text-on-primary|rounded-\[8px\])\b/;

async function open(page: Page) {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await goToDecember(page);
  await page.getByRole("button", { name: "+ 글 추가" }).click();
}

// 토큰 하나가 브라우저에서 계산된 색
const token = (page: Page, name: string) =>
  page.evaluate((cssVar) => {
    const probe = document.createElement("div");
    probe.style.color = `var(${cssVar})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);

const style = (locator: ReturnType<Page["locator"]>, property: string) =>
  locator.evaluate(
    (element, prop) =>
      getComputedStyle(element).getPropertyValue(prop) as string,
    property,
  );

// 진짜 함수가 하는 일처럼 글을 저장하고, 응답은 테스트가 정한 때 준다
async function storeLink(page: Page, route: Route, title: string) {
  const request = route.request();
  const table =
    new URL(request.url()).origin + "/rest/v1/checkin_retrospectives";
  const { apikey = "", authorization = "" } = request.headers();
  const headers = { apikey, authorization, prefer: "return=representation" };
  const created = await page.request.post(table, {
    headers,
    data: {
      member_id: SEOYEON,
      session: "2026-11",
      title,
      source_url: LINK,
      source_type: "other",
      presentation_order: 91,
      content_markdown: "본문",
      parse_status: "ok",
    },
  });
  expect(created.ok()).toBe(true);
  const id = ((await created.json()) as { id: string }[])[0]?.id ?? "";
  return {
    id,
    remove: () => page.request.delete(`${table}?id=eq.${id}`, { headers }),
  };
}

test("F29 링크로 등록하면 기다리는 동안 얼굴을 꾸미고, 등록 뒤 카드가 생긴다", async ({
  page,
  checkScreen,
}) => {
  const title = "F29 링크 등록";
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  let removeStored: (() => Promise<unknown>) | undefined;
  let calls = 0;
  await page.route(ENDPOINT, async (route) => {
    calls++;
    // 첫 번째는 글 없이 실패, 두 번째는 저장한 뒤 gate를 기다려 성공
    if (calls === 1) return route.fulfill({ json: { success: false } });
    const stored = await storeLink(page, route, title);
    removeStored = stored.remove;
    await gate;
    return route.fulfill({
      json: {
        success: true,
        data: {
          id: stored.id,
          updated_at: null,
          content_html: null,
          content_markdown: "본문",
        },
        image_urls: [],
      },
    });
  });

  try {
    await open(page);
    const dialog = page.getByRole("dialog", { name: "글 등록 방식 선택" });

    // 방식 선택
    const byLink = dialog.getByRole("button", { name: /링크로 등록/ });
    await expect(byLink).toBeVisible();
    expect(await style(byLink, "border-top-color")).toBe(
      await token(page, "--color-paper-line"),
    );
    await checkScreen("글 추가 방식 선택", false);
    await byLink.click();

    // 입력: 공통 부품 입력칸과 알약 버튼
    const link = dialog.getByLabel("링크");
    await link.fill(LINK);
    // 포커스 중에는 먹색 선이라, 눌러 있지 않은 제목 칸으로 확인한다
    const titleField = dialog.getByLabel("제목");
    expect(await style(titleField, "border-top-color")).toBe(
      await token(page, "--color-paper-line"),
    );
    expect(await style(titleField, "border-top-left-radius")).toBe("12px");
    const submit = dialog.getByRole("button", { name: "등록", exact: true });
    expect(await style(submit, "background-color")).toBe(
      await token(page, "--color-paper-ink"),
    );
    expect(await style(submit, "border-top-left-radius")).toBe("999px");
    await checkScreen("글 추가 링크 입력", false);

    // 실패 응답: 종이 안내가 보이고 입력은 남는다
    await submit.click();
    const failure = dialog.getByRole("alert");
    await expect(failure).toContainText("등록에 실패했습니다");
    expect(await style(failure, "border-top-left-radius")).toBe("12px");
    await expect(link).toHaveValue(LINK);
    await checkScreen("글 추가 실패 안내", false);

    // 다시 등록: 기다리는 동안 얼굴을 꾸민다
    await submit.click();
    const gameDialog = page.getByRole("dialog", {
      name: "이번 달 나의 감정은?",
    });
    await expect(gameDialog).toBeVisible();
    const done = gameDialog.getByRole("button", { name: "완료", exact: true });
    await expect(done).toBeDisabled();
    await expect(gameDialog.getByRole("status")).toBeVisible();
    await gameDialog.getByRole("button", { name: "색·모양" }).click();
    await gameDialog.getByRole("button", { name: "남색", exact: true }).click();
    expect(await style(done, "background-color")).toBe(
      await token(page, "--color-paper-ink"),
    );
    expect(await gameDialog.evaluate((el) => el.innerHTML)).not.toMatch(
      OLD_TOKENS,
    );
    await checkScreen("글 추가 얼굴 꾸미기", false);

    release();
    await expect(done).toBeEnabled();
    await done.click();
    await gameDialog.getByRole("button", { name: "확인" }).click();
    await expect(gameDialog).toBeHidden();

    // 등록 뒤 카드가 생기고, 꾸민 얼굴이 보인다
    const card = page.getByTestId("record-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(
      card.locator('path[fill="var(--color-emo-navy)"]'),
    ).toBeVisible();
  } finally {
    release();
    await removeStored?.();
  }
});

test("F29 파싱이 실패해 링크만 저장되면 종이 안내로 이유를 알려 준다", async ({
  page,
  checkScreen,
}) => {
  const title = "F29 링크만 저장";
  let removeStored: (() => Promise<unknown>) | undefined;
  await page.route(ENDPOINT, async (route) => {
    const stored = await storeLink(page, route, title);
    removeStored = stored.remove;
    return route.fulfill({
      json: {
        success: false,
        article_id: stored.id,
        error_code: "NO_CONTENT_NODE",
      },
    });
  });

  try {
    await open(page);
    // 단계마다 창 이름(제목)이 바뀌므로 열린 창으로 찾는다
    const dialog = page.locator("dialog[open]");
    await dialog.getByRole("button", { name: /링크로 등록/ }).click();
    await dialog.getByLabel("링크").fill(LINK);
    await dialog.getByRole("button", { name: "등록", exact: true }).click();
    await dialog.getByRole("button", { name: "완료", exact: true }).click();

    const notice = dialog.getByRole("status");
    await expect(notice).toContainText("파싱 실패 · 링크만 저장됨");
    await expect(notice).toContainText("본문을 찾지 못했어요");
    expect(await style(notice, "border-top-left-radius")).toBe("12px");
    expect(await dialog.evaluate((el) => el.innerHTML)).not.toMatch(OLD_TOKENS);
    await checkScreen("글 추가 링크만 저장됨", false);

    await dialog.getByRole("button", { name: "확인" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByTestId("record-card").filter({ hasText: title }),
    ).toBeVisible();
  } finally {
    await removeStored?.();
  }
});
