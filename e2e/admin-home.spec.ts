import { expect, test } from "./screen";

const draft = "다음 모임은 12월 20일이에요.\n회고 초안을 미리 올려 주세요.";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  await expect(page.getByRole("button", { name: "다음 달" })).toBeVisible();
});

test("F30 관리 홈은 제목과 종이 카드 두 개이고 카드로 각 화면에 간다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { level: 1, name: "관리", exact: true }),
  ).toBeVisible();
  const cards = page.getByRole("main").getByRole("link");
  await expect(cards).toHaveText([/리마인더/, /공지/]);
  const colors = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--color-paper-card)";
    document.body.append(probe);
    const token = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const seen = Array.from(document.querySelectorAll("main a")).map(
      (link) => getComputedStyle(link).backgroundColor,
    );
    return { token, seen };
  });
  expect(colors.seen).toEqual([colors.token, colors.token]);
  await checkScreen("01-admin-home");

  await page.getByRole("link", { name: "공지", exact: true }).click();
  await expect(page).toHaveURL("/admin/announcements");
  await page.getByRole("link", { name: "관리로 돌아가기" }).click();
  await expect(page).toHaveURL("/admin");
});

test("F30 공지 화면은 입력한 글을 맥락 칸 공지 카드 모양으로 미리 보여 준다", async ({
  page,
  checkScreen,
}, info) => {
  await page.goto("/admin/announcements");
  const content = page.getByRole("textbox", { name: "공지 내용" });
  await expect(content).toBeVisible();
  const preview = page.getByRole("group", { name: "맥락 칸 미리보기" });
  await expect(preview).toBeVisible();

  await content.fill(draft);
  const card = preview.getByRole("region", { name: "공지" });
  await expect(card).toContainText("다음 모임은 12월 20일이에요.");
  await expect(card).toContainText("회고 초안을 미리 올려 주세요.");
  // 저장하지 않았으므로 맥락 칸 카드와 같은 부품이 그린 글만 미리보기에 있다
  await expect(card.getByRole("heading", { name: "공지" })).toBeVisible();

  const [field, box] = await Promise.all([
    content.boundingBox(),
    preview.boundingBox(),
  ]);
  if (info.project.name === "390px") {
    // 폰은 입력 아래
    expect(box!.y).toBeGreaterThanOrEqual(field!.y + field!.height);
  } else {
    // 데스크톱은 입력 옆
    expect(box!.x).toBeGreaterThanOrEqual(field!.x + field!.width);
  }

  await page.mouse.move(0, 0);
  await checkScreen("02-announcement-preview");

  await content.fill("");
  await expect(card).toHaveCount(0);
  await expect(preview).toContainText("공지를 쓰면 여기에 보여요.");
});
