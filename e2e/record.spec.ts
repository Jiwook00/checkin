import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, goToDecember, test } from "./screen";

// 시드: 10월 회고 2편(11월 모임), 11월 회고 2편(12월 모임). 오늘은 12월 2일이라 12월 12일 모임이 다가온다.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await goToDecember(page);
});

const december = "/2026/12";
const november = "/2026/11";
const articleId = (number: number) =>
  `00000000-0000-4000-b000-00000000000${number}`;
// beforeEach가 연 페이지는 진짜 requestIdleCallback으로 본문을 미리 받는다. 새로고침 전에 요청을
// 세기 시작하면 그 요청이 섞인다(#365, CI처럼 느릴 때). 요청 세기·가로채기는 새 문서가 확정된
// 뒤(`commit`, 새 문서의 스크립트가 돌기 전)에 건다.
const reloadPage = (page: Page) => page.reload({ waitUntil: "commit" });
const isBodyRequest = (url: string) => {
  const { pathname, searchParams } = new URL(url);
  return (
    pathname === "/rest/v1/checkin_retrospectives" &&
    searchParams.get("select") === "id,content_html,content_markdown"
  );
};

test("#282 열린 달을 먼저 미리 받고 이웃 달로 넘어가며 읽을 때 본문을 재사용한다", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const callbacks = new Map<number, IdleRequestCallback>();
    let id = 0;
    window.requestIdleCallback = (callback) => {
      callbacks.set(++id, callback);
      return id;
    };
    window.cancelIdleCallback = (id) => callbacks.delete(id);
    window.addEventListener("run-idle", () => {
      for (const callback of callbacks.values())
        callback({ didTimeout: false, timeRemaining: () => 50 });
      callbacks.clear();
    });
  });
  await reloadPage(page);
  const ids: (string | null)[] = [];
  page.on("request", (request) => {
    if (isBodyRequest(request.url()))
      ids.push(new URL(request.url()).searchParams.get("id"));
  });
  const card = page.getByTestId("record-card").first();
  await expect(card).toContainText("11월 회고: 읽은 책 정리");
  expect(ids).toEqual([]);

  const responses = [1, 2, 3, 4].map((number) =>
    page
      .waitForResponse(
        (response) =>
          isBodyRequest(response.url()) &&
          response.url().includes(`id=eq.${articleId(number)}`),
        { timeout: 5000 },
      )
      .then((response) => response.finished()),
  );
  await page.evaluate(async () => {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    window.dispatchEvent(new Event("run-idle"));
  });
  await Promise.all(responses);
  expect(ids).toEqual([4, 3, 2, 1].map((number) => `eq.${articleId(number)}`));

  await card.getByRole("heading").click();
  await expect(
    page.getByRole("heading", { name: "읽은 책", level: 2 }),
  ).toBeVisible();
  expect(ids).toHaveLength(4);
});

for (const event of ["hover", "touchstart"] as const) {
  test(`#282 카드 ${event}로 시작한 본문 요청을 읽기 화면과 공유한다`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.requestIdleCallback = () => 1;
      window.cancelIdleCallback = () => {};
    });
    await reloadPage(page);
    const release = Promise.withResolvers<void>();
    let requests = 0;
    await page.route(
      (url) =>
        isBodyRequest(url.href) &&
        url.searchParams.get("id") === `eq.${articleId(4)}`,
      async (route) => {
        requests++;
        await release.promise;
        await route.continue();
      },
    );
    const card = page.getByTestId("record-card").first();
    try {
      if (event === "hover") await card.hover();
      else await card.dispatchEvent(event);
      await expect.poll(() => requests).toBe(1);
      await card.getByRole("heading").click();
      await expect(page.getByText("본문을 불러오는 중이에요")).toBeVisible();
    } finally {
      release.resolve();
    }
    await expect(
      page.getByRole("heading", { name: "읽은 책", level: 2 }),
    ).toBeVisible();
    expect(requests).toBe(1);
  });
}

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

test("P8 P9 #282 데이터 절약 모드에서는 목록과 카드 접근 시 본문을 받지 않고 글을 열 때 받는다", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    });
  });
  const listResponse = page.waitForResponse((response) =>
    /\/rest\/v1\/checkin_retrospectives\?.*select=[^&]*preview/.test(
      response.url(),
    ),
  );
  await reloadPage(page);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (isBodyRequest(request.url())) requests.push(request.url());
  });
  const rows = (await (await listResponse).json()) as Record<string, unknown>[];
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row).not.toHaveProperty("content_html");
    expect(row).not.toHaveProperty("content_markdown");
    expect(row).toHaveProperty("preview");
  }

  const card = page
    .getByTestId("record-card")
    .filter({ hasText: "11월 회고: 읽은 책 정리" });
  await expect(card).toContainText("복제 지연 챕터가 제일 재밌었다.");
  await card.hover();
  await card.dispatchEvent("touchstart");
  expect(requests).toEqual([]);
  const bodyRequest = page.waitForRequest((request) =>
    isBodyRequest(request.url()),
  );
  await card.getByText("11월 회고: 읽은 책 정리").click();
  expect((await bodyRequest).url()).toContain(`id=eq.${articleId(4)}`);
  const reader = page.getByRole("article", { name: "회고 읽기" });
  await expect(
    reader.getByRole("heading", { name: "읽은 책", level: 2 }),
  ).toBeVisible();
});

test("F4 읽기 화면에 포커스가 오면 즉시 Esc로 목록에 돌아간다", async ({
  page,
}) => {
  await page.evaluate(() => {
    function closeWhenFocused(event: FocusEvent) {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.ariaLabel !== "회고 읽기")
        return;
      document.removeEventListener("focusin", closeWhenFocused);
      document.documentElement.dataset.readerFocused = "true";
      target.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    document.addEventListener("focusin", closeWhenFocused);
  });

  await page.getByTestId("record-card").first().getByRole("heading").click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-reader-focused",
    "true",
  );
  await expect(page).toHaveURL(december);
  await expect(page.getByTestId("record-card")).toHaveCount(2);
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

test("F12 읽기 화면 머리는 제목 아래 한 줄이고 얼굴이 없으며 아래 본문과 띄워져 있다", async ({
  page,
  checkScreen,
}) => {
  const reader = page.getByRole("article", { name: "회고 읽기" });
  const byline = reader.getByTestId("reader-byline");
  const heading = reader.getByRole("heading", { level: 1 });
  const link = byline.getByRole("link", { name: "원문 열기 ↗" });

  await expect(page.getByTestId("record-card").first()).toBeVisible();
  await page.goto(`${december}/${articleId(4)}`);
  await expect(byline).toContainText("서연");
  await expect(link).toHaveAttribute("href", "https://example.com/checkin/ok");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(reader.locator("svg[viewBox='0 0 52 52']")).toHaveCount(0);
  await expect(byline).not.toContainText("월 회고");
  const nick = (await byline.boundingBox())!;
  const title = (await heading.boundingBox())!;
  const edit = (await reader
    .getByRole("button", { name: "글 수정" })
    .boundingBox())!;
  expect(nick.y).toBeGreaterThan(title.y);
  expect(nick.y - (title.y + title.height)).toBeLessThanOrEqual(16);
  expect(edit.y - (nick.y + nick.height)).toBeGreaterThanOrEqual(24);
  // 글 수정·삭제 줄과 본문 첫 줄 사이도 24px 이상 띄운다
  const body = (await reader.locator(".prose").first().boundingBox())!;
  expect(body.y - (edit.y + edit.height)).toBeGreaterThanOrEqual(24);
  await checkScreen("ok");

  for (const [id, nickname] of [
    [1, "민지"],
    [2, "준호"],
  ] as const) {
    await page.goto(`${november}/${articleId(id)}`);
    await expect(byline).toHaveText(nickname);
    await expect(byline.getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /원문 열기/ })).toHaveCount(1);
    await expect(reader.locator("svg[viewBox='0 0 52 52']")).toHaveCount(0);
  }
});

test("F10 달력으로 다른 모임 달에 간다", async ({ page, checkScreen }) => {
  const cards = page.getByTestId("record-card");
  await expect(
    page.getByRole("heading", { name: "11월을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(2);
  // 날짜를 정하는 중인 다음 모임 달: 안내, 글 추가, 초대 카드 (D-day는 없다)
  await expect(page.getByText("날짜를 정하는 중이에요").first()).toBeVisible();
  await expect(page.getByText(/^D-\d+$/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "+ 글 추가" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /\+ 내 회고 올리기/ }),
  ).toBeVisible();
  await expect(page.getByText("이달의 공통 질문")).toBeVisible();
  await checkScreen("날짜를 정하는 중인 달");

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
    page.getByRole("heading", { name: "2026년을 돌아보는 날" }),
  ).toBeVisible();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole("button", { name: "다음 달" })).toBeDisabled();
});

test("F11 배너 얼굴을 누르면 그 글이 열리고 주소가 바뀐다", async ({
  page,
}) => {
  const faces = page.getByTestId("banner-face");
  const reader = page.getByRole("article", { name: "회고 읽기" });
  const heading = reader.getByRole("heading", { level: 1 });

  await expect(faces).toHaveCount(2);
  await faces.first().click();
  await expect(page).toHaveURL(`${december}/${articleId(4)}`);
  await expect(heading).toHaveText("11월 회고: 읽은 책 정리");

  // 폰에서는 읽는 중에 배너가 숨으므로 목록으로 돌아가 두 번째 얼굴을 누른다
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(december);
  await faces.nth(1).click();
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  await expect(heading).toHaveText("11월 회고: 배포까지 갔다");
});

test("F11 읽는 글의 얼굴만 배너에 올라와 있다", async ({ page }) => {
  const cards = page.getByTestId("record-card");
  const up = page.locator('[data-testid="banner-face"][data-up="true"]');
  // 화면이 글을 따라간 뒤(그 얼굴이 읽는 중이 된 뒤)에 올라온 얼굴 수를 센다
  const expectOnlyReadingFaceUp = async (index: number) => {
    const face = page.getByTestId("banner-face").nth(index);
    await expect(face).toHaveAttribute("data-reading", "true");
    await expect(face).toHaveAttribute("data-up", "true");
    await expect(up).toHaveCount(1);
  };
  const next = page.getByRole("button", { name: /다음 글/ });

  // 카드에 마우스를 올린 채 눌러 열면 카드가 사라져 mouseleave가 오지 않는다
  await cards.first().hover();
  await cards.first().click();
  await expect(page).toHaveURL(`${december}/${articleId(4)}`);
  await expectOnlyReadingFaceUp(0);
  await next.click();
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  await expectOnlyReadingFaceUp(1);

  // 얼굴을 눌러 열면 그 얼굴에 포커스가 남는다
  await page.keyboard.press("Escape");
  await page.getByTestId("banner-face").first().click();
  await expect(page).toHaveURL(`${december}/${articleId(4)}`);
  await expectOnlyReadingFaceUp(0);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  await expectOnlyReadingFaceUp(1);

  // 목록으로 돌아오면 읽던 글의 얼굴이 내려온다
  await page.keyboard.press("Escape");
  await expect(up).toHaveCount(0);
});

test("F11 글 목록(옆 칸)에서 다른 글로 가도 올라온 얼굴은 하나다", async ({
  page,
}) => {
  test.skip(
    (page.viewportSize()?.width ?? 0) < 1024,
    "글 목록 옆 칸은 1024px 이상에서만 보인다",
  );
  const firstCard = page.getByTestId("record-card").first();
  await firstCard.hover();
  await firstCard.click();
  await expect(page).toHaveURL(`${december}/${articleId(4)}`);
  const list = page.getByRole("navigation", { name: "이달의 글 목록" });
  await list.getByRole("link", { name: /배포까지 갔다/ }).hover();
  await list.getByRole("link", { name: /배포까지 갔다/ }).click();
  await expect(page).toHaveURL(`${december}/${articleId(3)}`);
  const second = page.getByTestId("banner-face").nth(1);
  await expect(second).toHaveAttribute("data-reading", "true");
  await expect(second).toHaveAttribute("data-up", "true");
  await expect(
    page.locator('[data-testid="banner-face"][data-up="true"]'),
  ).toHaveCount(1);
});
