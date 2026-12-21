// F47 다른 멤버의 체크아웃 보기 (docs/acceptance.md, #371). 체크아웃 표는 시드에 없어 응답을 가짜로 채운다
import type { Page } from "@playwright/test";
import { checkoutFixture } from "../src/dev/checkout-story-fixtures";
import { expect, test } from "./screen";

const MINJI = "00000000-0000-4000-a000-000000000002";
const JUNHO = "00000000-0000-4000-a000-000000000003";
const SEOYEON = "00000000-0000-4000-a000-000000000004";

const people = {
  [MINJI]: { ...checkoutFixture("many").person, memberId: MINJI, who: "민지" },
  [JUNHO]: { ...checkoutFixture("few").person, memberId: JUNHO, who: "준호" },
};

async function mockCheckout(page: Page) {
  await page.route(
    (url) => url.pathname.endsWith("/checkin_year_review_people"),
    async (route) => {
      const params = new URL(route.request().url()).searchParams;
      if (params.get("select") === "data") {
        const id = params.get("member_id")?.replace("eq.", "") ?? "";
        const person = people[id as keyof typeof people];
        return route.fulfill({ json: person ? [{ data: person }] : [] });
      }
      return route.fulfill({
        json: Object.values(people).map((p) => ({
          member_id: p.memberId,
          who: p.who,
          record: [{ name: `${p.who}의 기록 이름`, reason: "지어낸 이유" }],
        })),
      });
    },
  );
}

async function login(page: Page, path: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockCheckout(page);
  await page.goto(path);
  await page.getByRole("button", { name: "민지", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "2026 체크아웃" }),
  ).toBeVisible();
}

const stage = (page: Page) => page.getByRole("group");

test("F47 멤버 버튼으로 고르기 장에 가서 다른 멤버의 첫 장을 연다", async ({
  page,
  checkScreen,
}) => {
  await login(page, "/checkout/2026");
  await page.getByRole("button", { name: "멤버", exact: true }).click();
  await expect(stage(page)).toHaveAttribute(
    "aria-label",
    "다른 멤버의 체크아웃",
  );
  const links = stage(page).getByRole("link");
  await expect(links).toHaveText([/^민지나/, /^준호/]);
  await checkScreen("checkout-members");

  await links.filter({ hasText: "준호" }).click();
  await expect(page).toHaveURL(`/checkout/2026/${JUNHO}#c=1`);
  await expect(stage(page)).toHaveAttribute("aria-label", "표지");

  const titles: string[] = [];
  for (let i = 0; i < 20; i++) {
    titles.push((await stage(page).getAttribute("aria-label")) ?? "");
    if (titles.at(-1) === "한 장 요약") break;
    await page.keyboard.press("ArrowRight");
  }
  expect(titles).toContain("준호의 한 줄들");
  expect(titles).toContain("준호의 기록");
  expect(titles.filter((t) => /^나의 |^나와 |내 답/.test(t))).toEqual([]);
  expect(titles).not.toContain("1월 시간");
  await expect(page.getByRole("button", { name: "이미지로 저장" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "링크 복사" })).toHaveCount(0);
  await checkScreen("checkout-other-summary");

  await page.getByRole("link", { name: /준호의 체크아웃 보는 중/ }).click();
  await expect(page).toHaveURL(/\/checkout\/2026(#c=\d+)?$/);
  await expect(page.getByRole("link", { name: /보는 중/ })).toHaveCount(0);
});

test("F47 체크아웃이 없는 멤버와 내 id 주소는 내 체크아웃으로 바뀐다", async ({
  page,
}) => {
  await login(page, `/checkout/2026/${SEOYEON}`);
  await expect(page).toHaveURL(/\/checkout\/2026(#c=\d+)?$/);
  await page.goto(`/checkout/2026/${MINJI}`);
  await expect(
    page.getByRole("heading", { name: "2026 체크아웃" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/checkout\/2026(#c=\d+)?$/);
});
