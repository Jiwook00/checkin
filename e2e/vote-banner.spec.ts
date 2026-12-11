import { expect, test } from "./screen";

test("F23 열린 투표의 배너는 투표 달의 색이고 달력 칸은 득표 단계로 진해진다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_vote_polls/);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await loaded;
  // 시드에 열린 투표(2026-12, 마감 12/3)와 응답 2개(5·9일, 9·13일)가 있다
  await page.goto("/vote");

  const banner = page.getByTestId("vote-banner");
  await expect(
    banner.getByRole("heading", { name: "12월 모임 날을 고르고 있어요" }),
  ).toBeVisible();
  await expect(banner).toContainText("12월 3일(목)까지");
  // 부제는 마감 날짜뿐이다. 시간 안내 문구는 배너 안에도 아래에도 없다
  await expect(banner).not.toContainText("평일은");
  await expect(page.getByText("시간도 골라요")).toHaveCount(0);
  await expect(page.getByText("가능한 날짜를 눌러요.")).toHaveCount(0);
  await expect(banner).toContainText("2/4명 투표");
  await expect(banner.getByTestId("vote-face")).toHaveCount(2);

  // 배너 바탕은 12월 달 색 토큰이다
  const colors = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--color-month-12)";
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

  // 칸의 인원은 V7 규칙(주말은 한 시간이라도 고른 사람 수)과 같고, 득표가 많을수록 단계가 높다
  const nine = page.locator('button[data-date="2026-12-09"]');
  const five = page.locator('button[data-date="2026-12-05"]');
  const thirteen = page.locator('button[data-date="2026-12-13"]');
  await expect(nine).toContainText("2명");
  await expect(five).toContainText("1명");
  await expect(thirteen).toContainText("1명");
  await expect(nine).toHaveAttribute("data-level", "4");
  await expect(five).toHaveAttribute("data-level", "2");
  await expect(thirteen).toHaveAttribute("data-level", "2");
  await checkScreen("일정 배너와 달력");
});
