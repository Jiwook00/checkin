import type { Page } from "@playwright/test";
import { checkoutFixture } from "../src/dev/checkout-story-fixtures";
import { expect, test } from "./screen";

const memberIds = {
  many: "00000000-0000-4000-a000-000000000002",
  few: "00000000-0000-4000-a000-000000000003",
};
const names = { many: "민지", few: "준호" };
const person = (profile: "many" | "few") => ({
  ...checkoutFixture(profile).person,
  memberId: memberIds[profile],
  ...(profile === "few"
    ? { who: names.few, words: null, themes: [], overlap: [], stories: [] }
    : {}),
  cover: [
    { kind: "photo", size: "large", src: `checkout-test/${profile}.svg` },
  ],
});

async function openCheckout(page: Page, profile: "many" | "few", hash = "") {
  const people = [person("many"), person("few")];
  const seed = checkoutFixture("many");
  const drawers = seed.shelves.map((shelf) => ({
    ...shelf,
    items: shelf.items.map((item, i) => ({
      ...item,
      entry: { ...item.entry, images: [`/checkout-test/drawer-${i}.svg`] },
    })),
  }));
  await page.route("**/rest/v1/checkin_year_review_people?**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const select = params.get("select");
    if (select === "data") {
      return route.fulfill({
        json: people
          .filter((p) => params.get("member_id") === `eq.${p.memberId}`)
          .map((data) => ({ data })),
      });
    }
    if (select === "who:data->>who,cover:data->cover") {
      return route.fulfill({
        json: people.filter(
          (p) => params.get("member_id") !== `neq.${p.memberId}`,
        ),
      });
    }
    return route.fulfill({
      json: people.map((p) => ({
        member_id: p.memberId,
        who: p.who,
        record: [],
      })),
    });
  });
  await page.route("**/rest/v1/checkin_year_reviews?**", (route) =>
    route.fulfill({
      json: [
        {
          data: {
            stats: seed.group,
            shelves: drawers,
            questions: seed.questions,
          },
        },
      ],
    }),
  );
  await page.route(
    (url) =>
      url.pathname.endsWith("/checkin_vote_polls") &&
      url.searchParams.get("status") === "eq.open",
    (route) =>
      route.fulfill({
        json: [
          {
            id: "00000000-0000-4000-d000-000000000001",
            status: "open",
            type: "offline",
            session: "2027-01",
            date_from: "2027-01-16",
            date_to: "2027-01-16",
            dates: ["2027-01-16"],
            time_start: "13:00",
            time_end: "17:00",
          },
        ],
      }),
  );
  await page.goto(`/checkout/2026${hash}`);
  await page.getByRole("button", { name: names[profile], exact: true }).click();
  await expect(
    page.getByRole("group", { name: hash ? "첫 문장" : "표지", exact: true }),
  ).toBeVisible();
}

for (const profile of ["many", "few"] as const) {
  test(`F48 표지부터 1월 시간까지 데이터가 있는 장만 넘긴다 (${profile})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCheckout(page, profile);
    const expected = [
      "표지",
      "숫자",
      "첫 문장",
      ...(profile === "many" ? ["자주 쓴 말", "많이 쓴 주제"] : []),
      "나의 한 줄들",
      ...(profile === "many"
        ? [
            "이어진 이야기",
            "나의 서랍",
            "공통 질문의 내 답",
            "같은 질문, 다른 사람의 답",
            "나와 겹친 사람",
          ]
        : []),
      "모임",
      "한 장 요약",
      "1월 시간",
    ];
    for (const [index, title] of expected.entries()) {
      await expect(
        page.getByRole("list", {
          name: `${expected.length + 1}장 중 ${index + 1}장`,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("group", { name: title, exact: true }),
      ).toBeVisible();
      if (title !== "1월 시간") await page.keyboard.press("ArrowRight");
    }
  });
}

test("F49 재생 중 오른쪽 탭은 끝 상태로 만들고 다음 탭은 다음 장을 연다", async ({
  page,
}) => {
  await openCheckout(page, "many", "#c=3");
  const chapter = page.getByRole("group", { name: "첫 문장", exact: true });
  const scene = chapter.locator(".story-scene:not([aria-hidden])");
  await expect(scene).toHaveClass(/\bplay\b/);
  const box = (await chapter.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.5);
  await expect(scene).toHaveClass(/\bdone\b/);
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.5);
  await expect(page.getByRole("group", { name: "자주 쓴 말" })).toBeVisible();
});

test("F50 표지를 다 받은 뒤 서랍 사진, 그 뒤 다른 멤버 사진을 받는다", async ({
  page,
}) => {
  const seen: string[] = [];
  const cover = Promise.withResolvers<void>();
  const drawer = Promise.withResolvers<void>();
  await page.route("**/checkout-test/*.svg", async (route) => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
    seen.push(name);
    if (name === "many.svg") await cover.promise;
    if (name === "drawer-0.svg") await drawer.promise;
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>',
    });
  });
  await openCheckout(page, "many");
  await expect.poll(() => seen.slice()).toEqual(["many.svg"]);
  cover.resolve();
  await expect.poll(() => seen.slice()).toEqual(["many.svg", "drawer-0.svg"]);
  drawer.resolve();
  await expect
    .poll(() => seen.slice())
    .toEqual([
      "many.svg",
      "drawer-0.svg",
      "drawer-1.svg",
      "drawer-2.svg",
      "few.svg",
    ]);
});
