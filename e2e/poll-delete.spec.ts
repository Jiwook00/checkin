import { expect, test } from "./screen";

test("F3 관리자가 확정 일정을 삭제하면 새로고침해도 없다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  // 앱이 보내는 요청의 주소와 로그인 헤더로 이 테스트만의 일정을 준비한다
  const request = await loaded;
  const polls = new URL(request.url()).origin + "/rest/v1/checkin_vote_polls";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  // 열린 투표가 있으면 확정 일정이 보이지 않아서 시드의 열린 투표를 잠시 닫는다
  const closed = await page.request.patch(polls + "?status=eq.open", {
    headers,
    data: { status: "closed" },
  });
  const seeds = (await closed.json()) as { id: string }[];
  let id = "";
  try {
    const created = await page.request.post(polls, {
      headers,
      data: {
        session: "2027-01",
        year: 2027,
        month: 1,
        status: "confirmed",
        date_from: "2027-01-06",
        date_to: "2027-01-06",
        time_weekday: "21:00",
        confirmed_date: "2027-01-06",
        confirmed_time: "21:00",
      },
    });
    expect(created.ok()).toBe(true);
    id = ((await created.json()) as { id: string }[])[0]?.id ?? "";

    await page.goto("/vote");
    const confirmed = page.getByText("1월 6일 (수)");
    await expect(confirmed).toBeVisible();

    const open = page.getByRole("button", { name: "일정 삭제" });
    const confirm = page.getByRole("button", { name: "삭제", exact: true });

    // 한 행도 지우지 못한 응답이면 실패를 알리고 일정을 남긴다
    await page.route(/\/rest\/v1\/checkin_vote_polls/, (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({ json: [] })
        : route.fallback(),
    );
    await open.click();
    await confirm.click();
    await expect(
      page.getByText("삭제에 실패했어요. 다시 시도해주세요."),
    ).toBeVisible();
    await expect(confirmed).toBeVisible();
    await checkScreen("삭제 실패");
    await page.unroute(/\/rest\/v1\/checkin_vote_polls/);

    await confirm.click();
    await expect(confirmed).toHaveCount(0);
    await page.reload();
    await expect(
      page.getByRole("button", { name: /일정 만들기/ }),
    ).toBeVisible();
    await expect(confirmed).toHaveCount(0);
    await checkScreen("삭제 후 새로고침");
  } finally {
    if (id) await page.request.delete(polls + "?id=eq." + id, { headers });
    for (const seed of seeds) {
      await page.request.patch(polls + "?id=eq." + seed.id, {
        headers,
        data: { status: "open" },
      });
    }
  }
});

test("F18 멤버에게는 투표 중 일정의 삭제 버튼이 없다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await loaded;
  // 시드에 열린 투표(2026-12)가 있다
  await page.goto("/vote");
  await expect(
    page.getByRole("heading", { name: "12월 모임 날을 고르고 있어요" }),
  ).toBeVisible();
  await expect(page.getByText("현황 보기")).toBeVisible();
  // 멤버의 ⋯ 메뉴에는 수정만 있다
  await page.getByRole("button", { name: "일정 더 보기" }).click();
  await expect(page.getByRole("menuitem", { name: "수정" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "삭제" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "삭제", exact: true }),
  ).toHaveCount(0);
  await checkScreen("멤버에게는 삭제 버튼이 없다");
});

test("F18 관리자는 투표 중 일정을 지운다", async ({ page, checkScreen }) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  const request = await loaded;
  const polls = new URL(request.url()).origin + "/rest/v1/checkin_vote_polls";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  // 시드의 열린 투표는 건드리지 않고 닫아 두었다가, 이 테스트만의 열린 투표를 지운다
  const closed = await page.request.patch(polls + "?status=eq.open", {
    headers,
    data: { status: "closed" },
  });
  const seeds = (await closed.json()) as { id: string }[];
  let id = "";
  try {
    const created = await page.request.post(polls, {
      headers,
      data: {
        session: "2027-02",
        year: 2027,
        month: 2,
        status: "open",
        type: "online",
        date_from: "2027-02-03",
        date_to: "2027-02-10",
        dates: ["2027-02-03", "2027-02-10"],
        time_weekday: "21:00",
      },
    });
    expect(created.ok()).toBe(true);
    id = ((await created.json()) as { id: string }[])[0]?.id ?? "";

    await page.goto("/vote");
    await expect(
      page.getByRole("heading", { name: "2월 모임 날을 고르고 있어요" }),
    ).toBeVisible();
    // 삭제는 ⋯ 메뉴에 있다
    await page.getByRole("button", { name: "일정 더 보기" }).click();
    const open = page.getByRole("menuitem", { name: "삭제" });
    await expect(open).toBeVisible();
    await checkScreen("관리자에게 삭제 메뉴가 보인다");
    await open.click();
    await page
      .getByText("일정을 삭제할까요?")
      .locator("xpath=../..")
      .getByRole("button", { name: "삭제", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: /일정 만들기/ }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("button", { name: /일정 만들기/ }),
    ).toBeVisible();
    await expect(page.getByText("현황 보기")).toHaveCount(0);
    await checkScreen("삭제 후 새로고침");
  } finally {
    if (id) await page.request.delete(polls + "?id=eq." + id, { headers });
    for (const seed of seeds) {
      await page.request.patch(polls + "?id=eq." + seed.id, {
        headers,
        data: { status: "open" },
      });
    }
  }
});
