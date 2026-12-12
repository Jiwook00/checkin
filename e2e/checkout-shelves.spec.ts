import type { YearReviewData, YearReviewShelf } from "../src/lib/year-review";
import { INTRO_SEEN_KEY } from "../src/lib/checkout-intro";
import { expect, test } from "./screen";

const checkoutPath = "/checkout/2026";
const yearReviewRequest = "**/rest/v1/checkin_year_reviews?*";
const photo = (n: number) => `https://photos.test/sts-${n}.svg`;

const entry = (n: number, images: string[] = []) => ({
  retroId: `retro-${n}`,
  who: n % 2 ? "도토리" : "구름",
  month: 3 + n,
  title: `${3 + n}월 회고 제목`,
  excerpt: `${n}번째 항목의 발췌입니다.\n둘째 줄이에요.`,
  images,
});

const game: YearReviewShelf = {
  key: "game",
  title: "게임",
  by: "플레이 기록",
  items: [
    {
      name: "슬레이 더 스파이어 2",
      meta: "도토리 · 4월 · 100시간",
      entry: entry(1, [photo(1)]),
    },
    {
      name: "Arc Raiders",
      meta: "구름 · 5월",
      entry: entry(2, [photo(1), photo(2)]),
    },
    { name: "포코피아", meta: "도토리 · 6월", entry: entry(3) },
    { name: "롤토체스", meta: "구름 · 7월", entry: entry(4) },
    { name: "POOLS", meta: "도토리 · 8월", entry: entry(5) },
    { name: "Duckov", meta: "구름 · 9월", entry: entry(6) },
  ],
};
const cook: YearReviewShelf = {
  key: "homecook",
  title: "집밥",
  by: "모임의 부엌",
  items: [{ name: "냉제육", meta: "구름 · 1월", entry: entry(7) }],
};

const yearReview: YearReviewData = {
  year: 2026,
  people: ["도토리", "구름"],
  stats: {
    meetings: 11,
    posts: 22,
    members: 2,
    chars: 5000,
    comments: 1,
    reactions: 2,
    engagementSince: null,
    firstPoster: { who: [], count: 0 },
  },
  months: [{ month: 1, posts: 2 }],
  timeline: [],
  shelves: [game, cook],
  questions: [],
  themes: [],
  awards: [],
  plans: [],
};

test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  // 입장 화면(#314)은 이미 본 탭으로 연다
  await page.addInitScript((key) => {
    sessionStorage.setItem(key, "1");
  }, INTRO_SEEN_KEY);
  await page.route(yearReviewRequest, (route) =>
    route.fulfill({ json: [{ data: yearReview }] }),
  );
  await page.route("https://photos.test/*", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#c46a85"/><circle cx="800" cy="450" r="260" fill="#fbf8f2"/></svg>',
    }),
  );
  await page.goto(checkoutPath);
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "회고에 나온 것들, 한 서랍에" }),
  ).toBeVisible();
});

test("F38 서랍 항목을 키보드로 열면 포커스가 패널로 가고, 닫으면 그 항목으로 돌아온다", async ({
  page,
  checkScreen,
}, info) => {
  await checkScreen(`checkout-shelves-${info.project.name}`);

  const opener = page.getByRole("button", { name: /^슬레이 더 스파이어 2/ });
  await opener.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "슬레이 더 스파이어 2" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { level: 2 })).toBeFocused();
  await expect(panel.getByText("게임 · 1 / 6")).toBeVisible();
  await expect(
    panel.getByText("도토리 · 4월 회고 「4월 회고 제목」"),
  ).toBeVisible();
  await expect(panel.getByText("1번째 항목의 발췌입니다.")).toBeVisible();
  await expect(
    panel.getByRole("img", { name: /도토리의 4월 회고 사진/ }),
  ).toBeVisible();
  await expect(
    panel.getByRole("link", { name: /이 회고 전체 읽기/ }),
  ).toHaveAttribute("href", "/2026/04/retro-1");
  await expect(panel.getByRole("button", { name: "이전 항목" })).toBeDisabled();
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).overflow,
    ),
  ).toBe("hidden");
  await checkScreen(`checkout-peek-${info.project.name}`, false);

  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(opener).toContainText("열어 봤어요");
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).overflow),
    )
    .not.toBe("hidden");
});

test("F38 패널의 이전·다음으로 같은 서랍을 넘기고, 닫기 버튼과 바깥 누르기로 닫는다", async ({
  page,
}, info) => {
  await page.getByRole("button", { name: /^슬레이 더 스파이어 2/ }).click();
  const panel = page.getByRole("dialog", { name: "슬레이 더 스파이어 2" });
  await panel.getByRole("button", { name: "다음 항목" }).click();

  const second = page.getByRole("dialog", { name: "Arc Raiders" });
  await expect(second.getByText("게임 · 2 / 6")).toBeVisible();
  // 사진이 여러 장이면 가로로 넘긴다
  await expect(second.getByRole("group", { name: "사진 1 / 2" })).toBeVisible();
  await expect(second.getByRole("img")).toHaveCount(2);
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("dialog", { name: "슬레이 더 스파이어 2" }),
  ).toBeVisible();
  // 다른 서랍으로는 넘어가지 않는다
  await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("dialog", { name: "Duckov" }).getByText("게임 · 6 / 6"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "다음 항목" })).toBeDisabled();

  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // 바깥(패널이 덮지 않는 쪽)을 누르면 닫힌다
  await page.getByRole("button", { name: /^냉제육/ }).click();
  await expect(page.getByRole("dialog", { name: "냉제육" })).toBeVisible();
  await page.mouse.click(info.project.name === "390px" ? 195 : 100, 40);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("F38 모바일은 서랍마다 4개만 보이고 더 보기로 펼친다. 넓은 화면은 모두 보인다", async ({
  page,
}, info) => {
  const fifth = page.getByRole("button", { name: /^POOLS/ });
  const more = page.getByRole("button", { name: "2개 더 보기" });
  if (info.project.name === "390px") {
    await expect(fifth).toBeHidden();
    await more.click();
    await expect(fifth).toBeVisible();
    await expect(more).toHaveCount(0);
    await expect(fifth).toBeFocused();
  } else {
    await expect(fifth).toBeVisible();
    await expect(more).toBeHidden();
  }
});

test("F38 폰 시트: 좌우로 밀어 다음 항목, 아래로 끌어 닫는다", async ({
  page,
  context,
}, info) => {
  test.skip(info.project.name !== "390px", "손짓은 폰 너비에서만 본다");
  const touch = await context.newCDPSession(page);
  const send = (type: string, x: number, y: number) =>
    touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });

  await page.getByRole("button", { name: /^슬레이 더 스파이어 2/ }).click();
  const sheet = page.getByRole("dialog", { name: "슬레이 더 스파이어 2" });
  await expect(sheet).toBeVisible();
  // 올라오는 움직임이 끝나면 화면 아래에 붙는다
  await expect
    .poll(async () => {
      const rect = await sheet.boundingBox();
      return rect ? Math.round(rect.y + rect.height) : 0;
    })
    .toBe(844);
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBe(0);
  expect(box.width).toBe(390);

  // 본문을 왼쪽으로 밀면 다음 항목
  const y = box.y + 260;
  await send("touchStart", 320, y);
  for (const x of [280, 240, 200, 160, 120]) await send("touchMove", x, y);
  await send("touchEnd", 120, y);
  await expect(page.getByRole("dialog", { name: "Arc Raiders" })).toBeVisible();

  // 위쪽 손잡이를 아래로 끌면 닫힌다
  const sheet2 = page.getByRole("dialog", { name: "Arc Raiders" });
  const top = (await sheet2.boundingBox())!.y + 12;
  await send("touchStart", 195, top);
  for (let dy = 40; dy <= 280; dy += 40) await send("touchMove", 195, top + dy);
  await send("touchEnd", 195, top + 280);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^슬레이 더 스파이어 2/ }),
  ).toBeFocused();
});
