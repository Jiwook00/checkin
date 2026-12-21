import { expect, test } from "./screen";

// #367 1월 오프라인 회고 시간 고르기 (V62~V65, F44). 체크아웃 장(#332)이 없어서 개발 전용 미리보기 경로에 부품을 띄운다
test("F44 /dev/vote-time에서 1월 16일 시간을 그어 고르고 보내면 내 응답에 그 날짜만 들어가고, 그은 뒤·보낸 뒤 화면이 바뀐다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  const request = await loaded;
  const origin = new URL(request.url()).origin + "/rest/v1/";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  // 시드 투표는 두고, 더 늦게 만든 오프라인 투표를 열린 투표로 쓴다(끝나면 지운다. 응답은 함께 지워진다)
  const created = await page.request.post(origin + "checkin_vote_polls", {
    headers,
    data: {
      session: "2027-01",
      year: 2027,
      month: 1,
      status: "open",
      type: "offline",
      date_from: "2027-01-02",
      date_to: "2027-01-16",
      dates: ["2027-01-02", "2027-01-09", "2027-01-16"],
      time_start: "12:00",
      time_end: "17:00",
    },
  });
  expect(created.ok()).toBe(true);
  const [poll] = (await created.json()) as { id: string }[];
  try {
    // 기존 /vote 화면은 그대로다: 시간 고르기가 없다
    await page.goto("/vote");
    await expect(page.getByTestId("vote-banner")).toBeVisible();
    await expect(page.getByText("몇 시에 올 수 있어요?")).toHaveCount(0);

    await page.goto("/dev/vote-time");
    const picker = page.getByRole("region", { name: "1월 16일 시간 고르기" });
    await expect(picker.getByText("토요일")).toBeVisible();
    await expect(picker.getByText("날짜 확정")).toBeVisible();
    const cells = picker.locator("[data-hour]");
    await expect(cells).toHaveCount(6);
    await expect(
      picker.getByRole("button", { name: "시간 보내기" }),
    ).toBeDisabled();
    await expect(picker.getByText("투표한 사람 0명")).toBeVisible();
    await checkScreen("시간 고르기 투표 전");

    // 칸 위의 손짓은 스크롤을 일으키지 않고 칸을 칠한다: 1시 칸에서 4시 칸까지 한 번에 긋는다
    const first = await cells.nth(1).boundingBox();
    const last = await cells.nth(4).boundingBox();
    if (!first || !last) throw new Error("칸을 찾지 못했어요");
    await page.mouse.move(first.x + first.width / 2, first.y + 40);
    await page.mouse.down();
    await page.mouse.move(last.x + last.width / 2, last.y + 40, { steps: 6 });
    await page.mouse.up();
    await expect(picker.locator("[aria-pressed=true]")).toHaveCount(4);
    await expect(picker.getByText("오후 1시~4시")).toBeVisible();
    await expect(cells.nth(0)).toHaveAttribute("aria-pressed", "false");
    await checkScreen("시간 고르기 그은 뒤");

    await picker.getByRole("button", { name: "시간 보내기" }).click();
    await expect(
      picker.getByRole("button", { name: "투표했어요" }),
    ).toBeVisible();
    await expect(picker.getByText("투표한 사람 1명")).toBeVisible();
    await checkScreen("시간 고르기 투표한 상태");

    // 새로고침하면 내 응답을 불러와 눌린 채로 시작한다
    await page.reload();
    await expect(picker.locator("[aria-pressed=true]")).toHaveCount(4);
    await expect(
      picker.getByRole("button", { name: "투표했어요" }),
    ).toBeVisible();

    // 칸을 눌러 바꾸면 "바꾼 시간 보내기"가 켜진다
    await cells.nth(1).click();
    await expect(cells.nth(1)).toHaveAttribute("aria-pressed", "false");
    await expect(
      picker.getByRole("button", { name: "바꾼 시간 보내기" }),
    ).toBeEnabled();

    const stored = await page.request.get(
      origin + `checkin_vote_responses?poll_id=eq.${poll?.id}&select=*`,
      { headers },
    );
    const rows = (await stored.json()) as {
      selected_dates: { date: string; hours: number[] }[];
    }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]?.selected_dates).toEqual([
      { date: "2027-01-16", hours: [13, 14, 15, 16] },
    ]);
  } finally {
    await page.request.delete(origin + `checkin_vote_polls?id=eq.${poll?.id}`, {
      headers,
    });
  }
});
