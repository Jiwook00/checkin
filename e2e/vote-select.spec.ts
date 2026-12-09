import { expect, test } from "./screen";

test("F26 후보 날을 눌러 시간을 고르고 저장하면 새로고침해도 남고, 못 가요로 저장하면 사라진다", async ({
  page,
  checkScreen,
}, info) => {
  const mobile = info.project.name === "390px";
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  const request = await loaded;
  const polls = new URL(request.url()).origin + "/rest/v1/checkin_vote_polls";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  // 시드의 열린 투표는 잠시 닫고, 평일·주말 후보가 모두 있는 투표를 따로 만든다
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
        date_from: "2026-12-09",
        date_to: "2026-12-13",
        dates: ["2026-12-09", "2026-12-12", "2026-12-13"],
        time_weekday: "21:00",
        time_start: "14:00",
        time_end: "21:00",
      },
    });
    expect(created.ok()).toBe(true);
    id = ((await created.json()) as { id: string }[])[0]?.id ?? "";

    await page.goto("/vote");
    const wednesday = page.locator('button[data-date="2026-12-09"]');
    const saturday = page.locator('button[data-date="2026-12-12"]');
    const sunday = page.locator('button[data-date="2026-12-13"]');
    const sheet = page.getByRole("dialog");

    // 날을 누르기만 해서는 고른 것이 아니다
    await wednesday.click();
    await expect(wednesday).toHaveAttribute("data-mine", "false");
    if (mobile) {
      // 폰: 아래에서 올라오는 시트에 그날의 시간 칩이 있다
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText("12월 9일 수요일");
    } else {
      await expect(sheet).toHaveCount(0);
      await expect(page.getByText("12월 9일 수요일")).toBeVisible();
    }
    await page.getByRole("button", { name: "21:00", exact: true }).click();
    await expect(wednesday).toHaveAttribute("data-mine", "true");
    // 시트는 모달이라 완료로 닫아야 다음 날을 누를 수 있다
    if (mobile) {
      await page.getByRole("button", { name: "완료", exact: true }).click();
      await expect(sheet).toHaveCount(0);
    }

    await saturday.click();
    await page.getByRole("button", { name: "16:00", exact: true }).click();
    await page.getByRole("button", { name: "19:00", exact: true }).click();
    await expect(saturday).toHaveAttribute("data-mine", "true");
    if (mobile) {
      await expect(
        page.getByRole("button", { name: /^1[69]:00$/ }),
      ).toHaveCount(2);
      await checkScreen("일정 시간 시트");
      await page.getByRole("button", { name: "완료", exact: true }).click();
      await expect(sheet).toHaveCount(0);
    } else {
      await checkScreen("일정 선택 패널");
    }
    await expect(page.getByText("3개 골랐어요")).toBeVisible();

    const saveButton = page.getByRole("button", { name: "저장", exact: true });
    await saveButton.click();
    await expect(page.getByRole("status")).toContainText("저장됐어요");
    // 폰은 스크롤 영역 안쪽이라 고른 날 칩 줄과 하단 막대가 보이게 내려서 찍는다
    await page
      .getByRole("button", { name: "이번엔 못 가요" })
      .scrollIntoViewIfNeeded();
    await checkScreen("일정 저장됨", !mobile);

    await page.reload();
    await expect(wednesday).toHaveAttribute("data-mine", "true");
    await expect(saturday).toHaveAttribute("data-mine", "true");
    await expect(sunday).toHaveAttribute("data-mine", "false");
    await expect(wednesday).toContainText("1명");

    // V6: 못 가요로 저장하면 고른 날이 모두 사라진다
    await page.getByRole("button", { name: "이번엔 못 가요" }).click();
    await expect(page.locator('button[data-mine="true"]')).toHaveCount(0);
    await saveButton.click();
    await expect(page.getByRole("status")).toContainText("저장됐어요");
    await checkScreen("일정 못 가요 저장됨");
    await page.reload();
    await expect(page.locator('button[data-mine="true"]')).toHaveCount(0);
    await expect(wednesday).not.toContainText("명");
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
