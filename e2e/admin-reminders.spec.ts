import { expect, test } from "./screen";
import type { ReminderDraft } from "../src/types";

const mail =
  "준호님, 이번 달 회고도 기다릴게요.\n배포까지 갔던 이야기가 좋았어요.";

function draft(
  id: string,
  memberId: string,
  status: ReminderDraft["status"],
): ReminderDraft {
  return {
    id,
    session: "2026-12",
    member_id: memberId,
    input: {
      name: "멤버",
      month: "12월",
      commonQuestion: "요즘 빠져 있는 것은?",
      notice: { writeLine: "", scheduleLine: "" },
      materials: [
        { kind: "goal", evidence: "테스트 붙이기", text: "다음 달 목표" },
      ],
      dropped: 0,
      source: { state: "normal" },
    },
    output: null,
    mail,
    model: "test-model",
    prompt_sha256: "0".repeat(64),
    tokens_in: 1200,
    tokens_out: 300,
    latency_ms: 4200,
    rule_scores: { json: { value: 1 }, voice: { value: 0, reason: "말끝" } },
    status,
    edited_mail: null,
    review_note: null,
    reviewed_at: null,
    sent_at: null,
    sent_via: null,
    created_at: "2026-12-02T01:00:00Z",
  };
}

const drafts = [
  draft(
    "00000000-0000-4000-e000-000000000001",
    "00000000-0000-4000-a000-000000000003",
    "draft",
  ),
  draft(
    "00000000-0000-4000-e000-000000000002",
    "00000000-0000-4000-a000-000000000001",
    "approved",
  ),
];

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.route("**/rest/v1/checkin_reminder_drafts*", (route) =>
    route.fulfill({ json: drafts }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  await expect(page.getByRole("button", { name: "다음 달" })).toBeVisible();
});

test("F32 리마인더 단계 표시는 먹색 알약이고 단계마다 종이 카드가 보인다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/admin/reminders");
  const steps = page.getByRole("navigation", { name: "리마인더 단계" });
  const first = steps.getByRole("button", { name: "① 공통 질문" });
  await expect(first).toHaveAttribute("aria-current", "step");
  const colors = await page.evaluate(() => {
    const color = (token: string) => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = `var(${token})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    };
    return {
      ink: color("--color-paper-ink"),
      card: color("--color-paper-card"),
    };
  });
  const background = (name: string, color: string) =>
    expect(steps.getByRole("button", { name })).toHaveCSS(
      "background-color",
      color,
    );
  await background("① 공통 질문", colors.ink);
  await background("② 초안 생성", colors.card);
  await expect(
    page.getByRole("heading", { name: "이번 달 공통 질문" }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await checkScreen("01-question");

  await steps.getByRole("button", { name: "② 초안 생성" }).click();
  await page.mouse.move(0, 0);
  await expect(
    page.getByRole("heading", { name: "멤버별 상태" }),
  ).toBeVisible();
  await background("② 초안 생성", colors.ink);
  await background("① 공통 질문", colors.card);
  await page.mouse.move(0, 0);
  await checkScreen("02-generate");
});

test("F32 검토 카드는 멤버 이름 옆에 가장 최근 글 얼굴을 보여 준다", async ({
  page,
  checkScreen,
}) => {
  await page.goto("/admin/reminders");
  await page.getByRole("button", { name: "③ 검토" }).click();
  const card = (nickname: string) =>
    page.getByRole("region", { name: nickname });
  await expect(card("준호")).toBeVisible();
  // 준호의 가장 최근 글(10월)은 주황, 글이 없는 관리자는 회색 얼굴이다
  await expect(card("준호").locator("svg path").first()).toHaveAttribute(
    "fill",
    "var(--color-emo-orange)",
  );
  await expect(card("관리자").locator("svg path").first()).toHaveAttribute(
    "fill",
    "var(--color-emo-gray)",
  );
  // 얼굴은 이름 바로 옆(같은 줄)에 있다
  const [face, title] = await Promise.all([
    card("준호").locator("svg").first().boundingBox(),
    card("준호").getByRole("heading", { name: "준호" }).boundingBox(),
  ]);
  expect(face!.x + face!.width).toBeLessThanOrEqual(title!.x + 1);
  expect(
    Math.abs(face!.y + face!.height / 2 - (title!.y + title!.height / 2)),
  ).toBeLessThan(face!.height);
  await expect(
    card("관리자").getByRole("button", { name: "HTML 복사" }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await checkScreen("03-review");

  await card("준호").getByRole("button", { name: "수정", exact: true }).click();
  await expect(
    card("준호").getByRole("textbox", { name: "메일 수정" }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await checkScreen("04-review-edit");
});
