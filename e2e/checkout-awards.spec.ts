import type { Page, TestInfo } from "@playwright/test";
import { INTRO_SEEN_KEY } from "../src/lib/checkout-intro";
import type { YearReviewData } from "../src/lib/year-review";
import { expect, test } from "./screen";

// F39 체크아웃 05 어워드·06 열한 달·07 1월의 나 (#313). 글 발췌는 지어낸 예시다.
const months = Array.from({ length: 11 }, (_, i) => ({
  month: i + 1,
  posts: 3,
}));
const people = ["도토리", "구름", "민트", "라떼"];

function row(who: string, id: string, empty: number[] = [], generic = -1) {
  return {
    who,
    cells: months.map(({ month }, i) =>
      empty.includes(month)
        ? null
        : i === generic
          ? {
              retroId: `${id}${month}`,
              title: `${month}월 회고`,
              heading: "월동 준비",
            }
          : { retroId: `${id}${month}`, title: `${who}의 ${month}월` },
    ),
  };
}

const entry = (who: string, month: number) => ({
  retroId: `${who}${month}`,
  who,
  month,
  title: "예시 글",
  excerpt: "예시 발췌",
  images: [],
});

const award = (id: string, name: string, winners: string[], stat: string) => ({
  id,
  name,
  rule: `${name}을 받는 기준`,
  winners,
  stat,
});

const review: YearReviewData = {
  year: 2026,
  people,
  stats: {
    meetings: 11,
    posts: 33,
    members: 4,
    chars: 12345,
    comments: 12,
    reactions: 21,
    engagementSince: "2026-04",
    firstPoster: { who: [], count: 0 },
  },
  months,
  timeline: [
    row("도토리", "d", [], 9),
    row("구름", "g", [2, 3, 7, 8, 9, 10, 11]),
    row("민트", "m", [1, 5]),
  ],
  shelves: [],
  questions: [],
  themes: [],
  awards: [
    award("calendar", "빈칸 없는 달력", ["도토리", "구름"], "11번 중 10번"),
    award("first", "첫 장을 연 사람", ["도토리"], "11번 중 6번 1등"),
    award("saga", "대하소설", ["민트"], "18,878자"),
    award("talk", "먼저 말을 건 사람", ["라떼"], "댓글 29개"),
    award("map", "동네 미식 지도", ["구름"], "맛집 7곳"),
    award("kitchen", "모임의 부엌", [], "요리 0가지"),
    award("dj", "모임의 DJ", ["민트"], "노래·앨범 6개"),
    award("short", "한 줄의 미학", ["라떼"], "4편 평균 53자"),
  ],
  plans: [
    {
      who: "도토리",
      jan: {
        text: "운동, 독서, 영어. 끊기면 비난 부탁드립니다.",
        entry: entry("도토리", 1),
      },
      steps: [2, 3, 4, 6, 8, 10].map((month) => ({
        month,
        text: `${month}월에 이어 간 한 줄`,
        entry: entry("도토리", month),
      })),
    },
    {
      who: "구름",
      jan: { text: "수습 통과!", entry: entry("구름", 1) },
      steps: [{ month: 10, text: "집들이", entry: entry("구름", 10) }],
    },
  ],
};

async function open(page: Page) {
  await page.addInitScript(
    (key) => sessionStorage.setItem(key, "1"),
    INTRO_SEEN_KEY,
  );
  await page.route("**/rest/v1/checkin_year_reviews?*", (route) =>
    route.fulfill({ json: [{ data: review }] }),
  );
  await page.goto("/checkout/2026");
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "올해의 기록상" }),
  ).toBeVisible();
}

// 폰의 사람별 가로 줄은 일부러 옆으로 밀린다. 페이지 자체에 가로 스크롤이 없는지만 본다
async function snap(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path, animations: "disabled", fullPage: true });
  await info.attach(name, { path, contentType: "image/png" });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

test("F39 봉투를 키보드로 열면 수상자(동점이면 모두)와 꽃가루가 카드 안에 나오고, 한 번에 모두 열고 닫는다", async ({
  page,
}, info) => {
  await open(page);
  const awards = page.getByRole("region", { name: "올해의 기록상" });
  const calendar = awards.getByRole("button", { name: /빈칸 없는 달력/ });
  await expect(calendar).toHaveAttribute("aria-pressed", "false");
  await expect(awards.getByText("눌러서 열기")).toHaveCount(8);
  expect((await calendar.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await calendar.focus();
  await page.keyboard.press("Enter");
  await expect(calendar).toHaveAttribute("aria-pressed", "true");
  await expect(calendar.getByText("도토리·구름")).toBeVisible();
  await expect(calendar.getByText("11번 중 10번")).toBeVisible();
  await expect(awards.getByRole("status")).toHaveText("8개 중 1개 열었어요");

  // 꽃가루는 카드 안에서만 보인다(카드가 넘침을 자른다)
  const confetti = calendar.locator(".checkout-confetti");
  await expect(confetti).toHaveCount(14);
  await expect(confetti.first()).toBeVisible();
  expect(
    await calendar.evaluate((card) => getComputedStyle(card).overflow),
  ).toBe("hidden");
  if (info.project.name === "390px") {
    await expect(awards.getByRole("listitem")).toHaveCount(8);
    const [a, b] = await Promise.all([
      awards.getByRole("listitem").nth(0).boundingBox(),
      awards.getByRole("listitem").nth(1).boundingBox(),
    ]);
    expect(a!.y).toBe(b!.y);
  }

  await page.keyboard.press("Space");
  await expect(calendar).toHaveAttribute("aria-pressed", "false");

  await awards.getByRole("button", { name: "한 번에 모두 열기" }).click();
  await expect(awards.getByRole("status")).toHaveText("8개 중 8개 열었어요");
  await expect(awards.getByText("이번엔 없어요")).toBeVisible();
  await expect(awards.getByText("노래·앨범 6개")).toBeVisible();
  await awards.getByRole("button", { name: "모두 닫기" }).click();
  await expect(awards.getByText("눌러서 열기")).toHaveCount(8);
  await expect(
    awards.getByRole("button", { name: "한 번에 모두 열기" }),
  ).toBeVisible();
});

test("F39 움직임 줄이기에서는 꽃가루와 움직임이 없다", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const awards = page.getByRole("region", { name: "올해의 기록상" });
  await awards.getByRole("button", { name: "한 번에 모두 열기" }).click();
  await expect(awards.getByText("대하소설").first()).toBeVisible();
  await expect(awards.locator(".checkout-confetti").first()).toBeHidden();
  expect(
    await awards.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await snap(page, info, `checkout-awards-opened-${info.project.name}`);
});

test("F39 열한 달은 사람별 줄이다: 빈 달은 점선 칸이고 'N월 회고'는 첫 소제목으로 보이며 제목을 누르면 그 회고로 간다", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const timeline = page.getByRole("region", {
    name: "제목만 이어 붙여도 한 해가 보여요",
  });
  const cloud = timeline.getByRole("group", { name: "구름의 열한 달" });
  await expect(cloud.getByRole("listitem")).toHaveCount(11);
  await expect(cloud.getByRole("link")).toHaveCount(4);
  await expect(cloud.getByText("글 없음")).toHaveCount(7);
  const dashed = cloud.getByRole("listitem").nth(1).locator("div").first();
  expect(await dashed.evaluate((el) => getComputedStyle(el).borderStyle)).toBe(
    "dashed",
  );

  const dotori = timeline.getByRole("group", { name: "도토리의 열한 달" });
  await expect(dotori.getByRole("link", { name: /월동 준비/ })).toBeVisible();
  await expect(dotori.getByText("10월 회고")).toHaveCount(0);

  if (info.project.name === "390px") {
    // 폰은 달 카드가 가로로 한 장씩 넘어가는 줄이다
    const strip = dotori.getByRole("list");
    expect(await strip.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
      true,
    );
    expect(
      await strip.evaluate((el) => getComputedStyle(el).scrollSnapType),
    ).toContain("x");
    await expect(dotori.getByText("· 옆으로 밀기")).toBeVisible();
  } else {
    const strip = dotori.getByRole("list");
    expect(await strip.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  }

  await cloud.getByRole("link", { name: /구름의 6월/ }).click();
  await expect(page).toHaveURL("/2026/06/g6");
});

test("F39 1월의 나에게서: 다짐 아래 그 뒤 흐름이 달·한 줄로 보이고 4개를 넘으면 더 보기로 펼친다", async ({
  page,
}, info) => {
  await open(page);
  const plans = page.getByRole("region", { name: "계획은 이렇게 흘러갔어요" });
  const dotori = plans
    .getByRole("listitem")
    .filter({ hasText: "운동, 독서, 영어" });
  await expect(dotori.getByText("1월에 적은 것")).toBeVisible();
  await expect(dotori.getByText("10월에 이어 간 한 줄")).toHaveCount(0);
  const more = dotori.getByRole("button", { name: "2개 더 보기" });
  await expect(more).toBeVisible();
  expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await more.click();
  await expect(dotori.getByText("10월에 이어 간 한 줄")).toBeVisible();
  await dotori.getByRole("button", { name: "접기" }).click();
  await expect(dotori.getByText("10월에 이어 간 한 줄")).toHaveCount(0);
  // 흐름이 적은 사람은 더 보기가 없다
  await expect(
    plans
      .getByRole("listitem")
      .filter({ hasText: "수습 통과" })
      .getByRole("button"),
  ).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await plans.scrollIntoViewIfNeeded();
  await snap(page, info, `checkout-awards-timeline-plans-${info.project.name}`);
  if (info.project.name === "390px") {
    await page.setViewportSize({ width: 360, height: 800 });
    await snap(page, info, "checkout-awards-timeline-plans-360px");
  }
});

test("F39 어워드·열한 달·1월의 나가 비어 있으면 그 코너를 그리지 않는다", async ({
  page,
}) => {
  await page.addInitScript(
    (key) => sessionStorage.setItem(key, "1"),
    INTRO_SEEN_KEY,
  );
  await page.route("**/rest/v1/checkin_year_reviews?*", (route) =>
    route.fulfill({
      json: [{ data: { ...review, awards: [], timeline: [], plans: [] } }],
    }),
  );
  await page.goto("/checkout/2026");
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "올해 우리 모임은" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "올해의 기록상" }),
  ).toHaveCount(0);
  await expect(page.getByText("1월의 나에게서")).toHaveCount(0);
});
