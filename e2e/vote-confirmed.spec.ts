import { expect, test } from "./screen";

test("F28 확정된 투표의 배너는 확정 일시와 그 시간을 고른 얼굴을 보이고, 현황 창은 득표 순으로 Esc에 닫힌다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  const request = await loaded;
  const polls = new URL(request.url()).origin + "/rest/v1/checkin_vote_polls";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  // 시드의 열린 투표(응답 2개: 5일 14·15시 / 9일 21시, 9일 21시 / 13일 20시)를 9일 21:00로 확정한다
  const confirmed = await page.request.patch(polls + "?status=eq.open", {
    headers,
    data: {
      status: "confirmed",
      confirmed_date: "2026-12-09",
      confirmed_time: "21:00",
    },
  });
  expect(confirmed.ok()).toBe(true);
  const seeds = (await confirmed.json()) as { id: string }[];
  try {
    await page.goto("/vote");

    const banner = page.getByTestId("vote-banner");
    await expect(
      banner.getByRole("heading", { name: "12월 9일 (수) 21:00 · 확정" }),
    ).toBeVisible();
    // 그 시간(9일 21:00)을 고른 두 사람의 얼굴이 선다
    await expect(banner.getByTestId("vote-face")).toHaveCount(2);
    // 초록 "확정됨" 칩은 없다
    await expect(page.getByText("확정됨")).toHaveCount(0);
    await checkScreen("확정된 일정 배너");

    // 현황 보기: V5 순서(득표 많은 순), 날짜·시간·인원
    const opener = banner.getByRole("button", { name: "현황 보기" });
    await opener.click();
    const tally = page.getByRole("dialog", { name: "득표 현황" });
    await expect(tally).toBeVisible();
    const rows = tally.getByTestId("tally-row");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(0)).toContainText("12월 9일 (수) 21:00");
    await expect(rows.nth(0)).toContainText("2/4명");
    await expect(rows.nth(1)).toContainText("12월 5일 (토) 14:00");
    await expect(rows.nth(1)).toContainText("1/4명");
    await expect(rows.nth(3)).toContainText("12월 13일 (일) 20:00");
    // 이미 확정되어서 마감하기는 없다
    await expect(tally.getByRole("button", { name: "마감하기" })).toHaveCount(
      0,
    );
    await checkScreen("확정 뒤 득표 현황");

    await page.keyboard.press("Escape");
    await expect(tally).toBeHidden();
    await expect(opener).toBeFocused();
  } finally {
    for (const seed of seeds) {
      await page.request.patch(polls + "?id=eq." + seed.id, {
        headers,
        data: { status: "open", confirmed_date: null, confirmed_time: null },
      });
    }
  }
});
