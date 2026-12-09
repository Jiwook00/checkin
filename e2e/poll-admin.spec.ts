import { expect, test } from "./screen";

test("F29 관리자가 투표가 없는 달에서 온라인 투표를 만들면 배너가 그 달 색이 되고, 수정 창에서 마감을 바꾸면 배너가 바뀐다", async ({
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

  // 시드의 열린 투표는 잠시 닫아서 투표가 없는 상태를 만든다
  const closed = await page.request.patch(polls + "?status=eq.open", {
    headers,
    data: { status: "closed" },
  });
  expect(closed.ok()).toBe(true);
  const seeds = (await closed.json()) as { id: string }[];
  try {
    await page.goto("/vote");
    await expect(page.getByText("진행 중인 일정 투표가 없어요")).toBeVisible();
    await checkScreen("투표 없음");

    const opener = page.getByRole("button", { name: "투표 만들기" });
    await opener.click();

    // 1단계: 유형 고르기
    const dialog = page.getByRole("dialog", { name: "투표 만들기" });
    await expect(dialog).toBeVisible();
    await checkScreen("만들기 1단계");
    await dialog.getByRole("button", { name: /온라인 미팅/ }).click();

    // 2단계: 입력칸은 라벨이 있는 PaperField다
    await dialog.getByLabel("시작일").fill("2027-03-01");
    await dialog.getByLabel("종료일").fill("2027-03-10");
    await dialog.getByLabel("투표 마감").fill("2027-03-03");
    await checkScreen("만들기 2단계");
    await dialog.getByRole("button", { name: "투표 열기" }).click();
    await expect(dialog).toBeHidden();

    // 배너는 3월 달 색 토큰이다
    const banner = page.getByTestId("vote-banner");
    await expect(
      banner.getByRole("heading", { name: "3월 모임 날을 고르고 있어요" }),
    ).toBeVisible();
    await expect(banner).toContainText("3월 3일(수)까지");
    const colors = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--color-month-3)";
      document.body.append(probe);
      const token = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const banner = document.querySelector('[data-testid="vote-banner"]');
      return {
        token,
        seen: banner ? getComputedStyle(banner).backgroundColor : "",
      };
    });
    expect(colors.seen).toBe(colors.token);
    await checkScreen("만들어진 투표 배너");

    // 수정 창에서 마감을 바꾸면 배너의 마감이 바뀐다
    await banner.getByRole("button", { name: "일정 더 보기" }).click();
    await page.getByRole("menuitem", { name: "수정" }).click();
    const edit = page.getByRole("dialog", { name: "일정 수정" });
    await expect(edit).toBeVisible();
    await expect(edit.getByLabel("투표 마감")).toHaveValue("2027-03-03");
    await edit.getByLabel("투표 마감").fill("2027-03-04");
    await checkScreen("수정 창");
    await edit.getByRole("button", { name: "저장" }).click();
    await expect(edit).toBeHidden();
    await expect(banner).toContainText("3월 4일(목)까지");

    // 새로고침해도 남는다
    await page.reload();
    await expect(page.getByTestId("vote-banner")).toContainText(
      "3월 4일(목)까지",
    );
  } finally {
    // 만든 투표는 지우고 시드의 투표를 다시 연다
    await page.request.delete(polls + "?session=eq.2027-03", { headers });
    for (const seed of seeds) {
      await page.request.patch(polls + "?id=eq." + seed.id, {
        headers,
        data: { status: "open" },
      });
    }
  }
});

test("F29 일정 삭제 확인 창은 PaperDialog이고 취소·Esc로 닫혀도 일정이 남는다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  await loaded;
  // 시드의 열린 투표(2026-12)가 있다
  await page.goto("/vote");
  const banner = page.getByTestId("vote-banner");
  await banner.getByRole("button", { name: "일정 더 보기" }).click();
  await page.getByRole("menuitem", { name: "삭제" }).click();

  const confirm = page.getByRole("dialog", { name: "일정을 삭제할까요?" });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText("되돌릴 수 없어요");
  await checkScreen("삭제 확인 창");
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(banner).toBeVisible();

  await banner.getByRole("button", { name: "일정 더 보기" }).click();
  await page.getByRole("menuitem", { name: "삭제" }).click();
  await confirm.getByRole("button", { name: "취소" }).click();
  await expect(confirm).toBeHidden();
  await expect(banner).toBeVisible();
});
