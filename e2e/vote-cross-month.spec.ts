import { expect, test } from "./screen";

test("#171 같은 일자의 두 달에 각각 투표하고 다음 달 날짜를 확정한다", async ({
  page,
  checkScreen,
}, info) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  const request = await loaded;
  const polls = new URL(request.url()).origin + "/rest/v1/checkin_vote_polls";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  const closed = await page.request.patch(polls + "?status=eq.open", {
    headers,
    data: { status: "closed" },
  });
  expect(closed.ok()).toBe(true);
  const previous = (await closed.json()) as { id: string }[];
  let id = "";
  try {
    const created = await page.request.post(polls, {
      headers,
      data: {
        session: "2026-12",
        year: 2026,
        month: 12,
        date_from: "2026-12-05",
        date_to: "2027-01-05",
        dates: ["2026-12-05", "2027-01-05"],
        time_weekday: "21:00",
      },
    });
    expect(created.ok()).toBe(true);
    id = ((await created.json()) as { id: string }[])[0]?.id ?? "";

    await page.goto("/vote");
    const december = page.locator('button[data-date="2026-12-05"]');
    const january = page.locator('button[data-date="2027-01-05"]');
    const mobile = info.project.name === "390px";
    await december.click();
    await page.getByRole("button", { name: "20:00", exact: true }).click();
    if (mobile) {
      await page.getByRole("button", { name: "완료", exact: true }).click();
    }
    await january.click();
    await page.getByRole("button", { name: "21:00", exact: true }).click();
    if (mobile) {
      await page.getByRole("button", { name: "완료", exact: true }).click();
    }
    await page.getByRole("button", { name: "저장", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("저장됐어요");
    await page.reload();
    await expect(december).toContainText("1명");
    await expect(january).toContainText("1명");
    await expect(december).toHaveAttribute("data-mine", "true");
    await expect(january).toHaveAttribute("data-mine", "true");
    await checkScreen("cross-month-calendar");

    await page.getByRole("button", { name: "현황 보기" }).click();
    const tally = page.getByRole("dialog", { name: "득표 현황" });
    await expect(tally.getByText("12월 5일 (토) 20:00")).toBeVisible();
    await expect(tally.getByText("1월 5일 (화) 21:00")).toBeVisible();
    await checkScreen("cross-month-tally");
    await page.getByRole("button", { name: "마감하기", exact: true }).click();
    await page.getByRole("button", { name: /1월 5일 \(화\) 21:00/ }).click();
    await page.getByRole("button", { name: "이 날짜로 확정" }).click();
    await expect(page.getByText("1월 5일 (화)", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("1월 5일 (화)", { exact: true })).toBeVisible();
  } finally {
    if (id) await page.request.delete(polls + "?id=eq." + id, { headers });
    for (const poll of previous) {
      await page.request.patch(polls + "?id=eq." + poll.id, {
        headers,
        data: { status: "open" },
      });
    }
  }
});
