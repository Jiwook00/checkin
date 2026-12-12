import { INTRO_SEEN_KEY } from "../src/lib/checkout-intro";
import type { YearReviewData, YearReviewEntry } from "../src/lib/year-review";
import { expect, test } from "@playwright/test";

const people = ["도토리", "구름", "참새", "나무", "여울", "솔", "단풍", "달"];
const entry = (
  who: string,
  month: number,
  excerpt: string,
): YearReviewEntry => ({
  retroId: `sample-${people.indexOf(who)}-${month}`,
  who,
  month,
  title: `${month}월의 기록`,
  excerpt,
  images: [],
});

const firstAnswer = entry("도토리", 11, "비 오는 날에는 따뜻한 차를 우려요.");
const question = "비 오는 날 어떤 음료를 마시나요?";
const themeTitle = "동네를 걷는 시간";
const scene = "새로 발견한 골목과 작은 공원";
const review: YearReviewData = {
  year: 2026,
  people,
  stats: {
    meetings: 11,
    posts: 32,
    members: people.length,
    chars: 10240,
    comments: 4,
    reactions: 11,
    engagementSince: null,
    firstPoster: { who: ["도토리"], count: 3 },
  },
  months: Array.from({ length: 11 }, (_, i) => ({ month: i + 1, posts: 3 })),
  timeline: [],
  shelves: [],
  questions: [
    {
      month: 11,
      question,
      answers: [
        {
          who: "도토리",
          answer: "따뜻한 우롱차",
          note: "천천히 두 번 우려요.",
          entry: firstAnswer,
        },
        {
          who: "구름",
          answer: "보리차",
          note: "주전자 가득 끓여요.",
          entry: entry("구름", 11, "손이 시리면 보리차부터 끓여요."),
        },
        {
          who: "참새",
          answer: "코코아",
          note: "우유를 먼저 데워요.",
          entry: entry("참새", 11, "우유에 코코아를 타 마셨어요."),
        },
      ],
    },
  ],
  themes: [
    {
      title: themeTitle,
      when: "2월 → 11월",
      quote: scene,
      people: [
        {
          who: "도토리",
          entries: [
            entry("도토리", 11, "늦가을에 골목을 다시 찾았어요."),
            entry("도토리", 2, "골목에서 작은 서점을 발견했어요."),
          ],
        },
        {
          who: "구름",
          entries: [entry("구름", 5, "작은 공원을 한 바퀴 돌았어요.")],
        },
      ],
    },
    {
      title: "계절의 색을 담기",
      when: "4월 · 10월",
      quote: "꽃잎과 단풍을 색연필로 옮긴 날들",
      people: [
        { who: "나무", entries: [entry("나무", 4, "분홍 꽃잎을 그렸어요.")] },
        { who: "단풍", entries: [entry("단풍", 10, "붉은 단풍을 그렸어요.")] },
      ],
    },
  ],
  awards: [],
  plans: [],
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (key) => sessionStorage.setItem(key, "1"),
    INTRO_SEEN_KEY,
  );
  await page.route("**/rest/v1/checkin_year_reviews?*", (route) =>
    route.fulfill({ json: [{ data: review }] }),
  );
  await page.goto("/checkout/2026");
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "열한 장",
    { timeout: 15_000 },
  );
});

test("F40 공통 질문의 답 카드에서 해당 글의 발췌를 열고 닫는다", async ({
  page,
}) => {
  const section = page.getByRole("region", { name: "같은 질문, 다른 대답" });
  await expect(section.getByText(question)).toBeVisible();
  await expect(section.getByText("11월", { exact: true })).toBeVisible();
  const answer = section.getByRole("button", { name: /도토리.*따뜻한 우롱차/ });
  await expect(answer).toContainText("천천히 두 번 우려요.");
  await answer.click();
  const panel = page.getByRole("dialog", { name: "따뜻한 우롱차" });
  await expect(panel.getByRole("heading")).toBeFocused();
  await expect(panel.getByText(firstAnswer.excerpt)).toBeVisible();
  await expect(
    panel.getByRole("link", { name: /이 회고 전체 읽기/ }),
  ).toHaveAttribute("href", `/2026/11/${firstAnswer.retroId}`);
  await page.keyboard.press("Escape");
  await expect(answer).toBeFocused();
});

test("F41 교집합 점·칩은 한 사람의 글만 월순으로, 주제는 모두의 글을 사람별로 연다", async ({
  page,
}, info) => {
  const mobile = info.project.name === "390px";
  const section = page.getByRole("region", { name: /같이 붙잡고 있던 것들/ });
  if (mobile) await expect(section.getByRole("table")).toBeHidden();
  else await expect(section.getByRole("table")).toBeVisible();
  await expect(
    section.getByText(scene).filter({ visible: true }),
  ).toBeVisible();
  const dot = section.getByRole("button", {
    name: `도토리 · ${themeTitle}`,
    exact: true,
  });
  await expect(
    section.getByRole("button", { name: `참새 · ${themeTitle}` }),
  ).toHaveCount(0);
  const dotBox = (await dot.boundingBox())!;
  expect(dotBox.width).toBeGreaterThanOrEqual(44);
  expect(dotBox.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()?.width,
  );

  await page
    .getByRole("heading", { name: "같은 질문, 다른 대답" })
    .scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    document
      .getElementById("checkout-questions")
      ?.closest("section")
      ?.scrollIntoView();
    window.scrollBy(0, -16);
  });
  const overview = info.outputPath(
    `checkout-questions-${info.project.name}.png`,
  );
  await page.screenshot({ path: overview, animations: "disabled" });
  await info.attach("03 질문 · 04 교집합", {
    path: overview,
    contentType: "image/png",
  });

  if (!mobile) {
    await dot.hover();
    const scale = () =>
      dot.locator("span").evaluate((dot) => getComputedStyle(dot).scale);
    await expect.poll(scale).toBe("1.4");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(scale).toBe("none");
  }

  await dot.click();
  const personPanel = page.getByRole("dialog", {
    name: `도토리의 ${themeTitle}`,
  });
  await expect(personPanel.locator("blockquote")).toHaveText([
    "골목에서 작은 서점을 발견했어요.",
    "늦가을에 골목을 다시 찾았어요.",
  ]);
  await page.keyboard.press("Escape");
  await expect(dot).toBeFocused();

  await section
    .getByRole("button", { name: new RegExp(`^${themeTitle}`) })
    .click();
  const themePanel = page.getByRole("dialog", {
    name: themeTitle,
    exact: true,
  });
  await expect(themePanel.locator("blockquote")).toHaveText([
    "골목에서 작은 서점을 발견했어요.",
    "늦가을에 골목을 다시 찾았어요.",
    "작은 공원을 한 바퀴 돌았어요.",
  ]);
  const peek = info.outputPath(`checkout-theme-peek-${info.project.name}.png`);
  await page.screenshot({ path: peek, animations: "disabled" });
  await info.attach("04 교집합 패널", { path: peek, contentType: "image/png" });
  const panelBox = (await themePanel.boundingBox())!;
  const viewport = page.viewportSize()!;
  if (mobile) {
    expect(panelBox.width).toBe(viewport.width);
    expect(panelBox.y + panelBox.height).toBeCloseTo(viewport.height, 0);
  } else {
    expect(panelBox.x + panelBox.width).toBeCloseTo(viewport.width, 0);
    expect(panelBox.height).toBe(viewport.height);
  }
});

test.describe("터치 화면", () => {
  test.use({ hasTouch: true });
  test.skip(
    ({ browserName, viewport }) =>
      browserName !== "chromium" || viewport?.width !== 390,
    "Chromium의 좁은 화면에서 터치 입력을 확인한다",
  );

  test("F40·F41 360px에서 답 줄을 옆으로 밀면 한 장씩 붙고 페이지는 옆으로 밀리지 않는다", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 360, height: 844 });
    const row = page.getByRole("list", { name: question });
    await row.scrollIntoViewIfNeeded();
    const first = row.getByRole("button", { name: /따뜻한 우롱차/ });
    const second = row.getByRole("button", { name: /보리차/ });
    const firstBox = (await first.boundingBox())!;
    const touch = await context.newCDPSession(page);
    const y = Math.round(firstBox.y + firstBox.height / 2);
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 290, y }],
    });
    for (const x of [250, 210, 170, 130, 90, 50]) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y }],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(async () => Math.round((await second.boundingBox())!.x))
      .toBe(Math.round(firstBox.x));
    await second.tap();
    await expect(page.getByRole("dialog", { name: "보리차" })).toBeVisible();
    await page.getByRole("button", { name: "닫기" }).tap();
    const quote = page.getByText(scene).filter({ visible: true });
    await quote.scrollIntoViewIfNeeded();
    const box = (await quote.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(
      page.getByRole("dialog", { name: themeTitle, exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "닫기" }).tap();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  });
});
