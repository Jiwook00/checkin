import { expect, goToDecember, test } from "./screen";

const notice = "다음 모임 전에 회고 초안을 올려 주세요.";
const revisedNotice = "다음 모임 하루 전까지 회고 초안을 올려 주세요.";
const question = "이번 달 가장 오래 붙잡고 있던 문제는 무엇이었나요?";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
});

test("#194 관리에서 공지를 등록하고 수정하고 내린다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "10월을 돌아보는 날" }),
  ).toBeVisible();
  const openMenu = page.getByRole("button", { name: "메뉴 열기" });
  if (await openMenu.isVisible()) await openMenu.click();
  await page.getByRole("link", { name: "관리", exact: true }).click();
  await expect(page).toHaveURL("/admin");
  await expect(
    page.getByRole("heading", { name: "관리", exact: true }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await checkScreen("01-admin");

  await page.getByRole("link", { name: "리마인더", exact: true }).click();
  await expect(page).toHaveURL("/admin/reminders");
  await expect(
    page.getByRole("heading", { name: "리마인더", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("불러오는 중...", { exact: true })).toHaveCount(
    0,
  );
  await checkScreen("02-reminders");
  await page.getByRole("link", { name: "관리로 돌아가기" }).click();
  await expect(page).toHaveURL("/admin");

  await page.getByRole("link", { name: "공지", exact: true }).click();
  await expect(page).toHaveURL("/admin/announcements");
  const drop = page.getByRole("button", { name: "공지 내리기" });
  const content = page.getByRole("textbox", { name: "공지 내용" });
  await expect(content).toBeVisible();
  const existingNotice = await content.inputValue();
  if (existingNotice) await drop.click();
  const publish = page.getByRole("button", { name: "공지 등록" });
  await expect(publish).toBeVisible();
  await content.fill(notice);
  await publish.click();
  const save = page.getByRole("button", { name: "수정 저장" });
  await expect(save).toBeVisible();
  await content.fill(revisedNotice);
  await save.click();
  await expect(page.getByRole("status")).toHaveText("공지를 수정했어요.");
  await page.reload();
  await expect(content).toHaveValue(revisedNotice);
  await checkScreen("03-announcements");

  const rail = page.getByRole("complementary");
  await page.goto("/");
  await goToDecember(page);
  const calendar = rail.getByRole("button", { name: "이전 달" });
  const questionText = rail.getByText(question);
  const renderedNotice = rail.getByRole("region", { name: "공지" });
  await expect(questionText).toBeVisible();
  await expect(renderedNotice).toContainText(revisedNotice);
  await expect(page.getByText(revisedNotice, { exact: true })).toHaveCount(1);
  await expect(renderedNotice.getByRole("button")).toHaveCount(0);
  expect((await questionText.boundingBox())!.y).toBeLessThan(
    (await renderedNotice.boundingBox())!.y,
  );
  await checkScreen("04-record-with-question");
  await calendar.click();
  await expect(page).toHaveURL("/2026/11");
  await expect(questionText).toHaveCount(0);
  await expect(renderedNotice).toBeVisible();
  expect((await calendar.boundingBox())!.y).toBeLessThan(
    (await renderedNotice.boundingBox())!.y,
  );
  await checkScreen("05-record-without-question");

  await page.goto("/vote");
  await expect(
    page.getByRole("heading", { name: "12월 모임 날을 고르고 있어요" }),
  ).toBeVisible();
  await expect(page.getByText(revisedNotice, { exact: true })).toHaveCount(0);
  await expect(publish).toHaveCount(0);
  await page.goto("/admin/announcements");
  await drop.click();
  await expect(page.getByRole("status")).toHaveText("공지를 내렸어요.");
  const fetchAnnouncement = page.waitForResponse(
    (response) =>
      response.url().includes("/rest/v1/checkin_announcements?") &&
      response.ok(),
  );
  await page.goto("/");
  await fetchAnnouncement;
  await expect(calendar).toBeVisible();
  await expect(renderedNotice).toHaveCount(0);
  if (existingNotice) {
    await page.goto("/admin/announcements");
    await content.fill(existingNotice);
    await publish.click();
    await expect(page.getByRole("status")).toHaveText("공지를 등록했어요.");
  }
});

test("#194 멤버는 관리 화면에 들어갈 수 없다", async ({ page }) => {
  await page.goto("/admin/announcements");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: "10월을 돌아보는 날" }),
  ).toBeVisible();
  for (const path of ["/admin", "/admin/announcements"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/");
  }
});
