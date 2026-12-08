// F16·F17 글 수정 화면에서 이달의 얼굴 바꾸기 (docs/acceptance.md, #211)
import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

const SEOYEON = "00000000-0000-4000-a000-000000000004";
const DEFAULT_FACE = {
  color: "yellow",
  shape: "blob1",
  eyes: "dots",
  nose: "none",
  mouth: "smile",
};

// 시드 글은 건드리지 않고, 이 테스트만의 글을 만들었다가 지운다
async function withArticle(
  page: Page,
  fields: object,
  run: (article: {
    id: string;
    read: () => Promise<{ title: string; avatar: unknown }>;
  }) => Promise<void>,
) {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  const loaded = page.waitForRequest(/\/rest\/v1\/checkin_retrospectives/);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  const request = await loaded;
  const table =
    new URL(request.url()).origin + "/rest/v1/checkin_retrospectives";
  const { apikey = "", authorization = "" } = await request.allHeaders();
  const headers = { apikey, authorization, prefer: "return=representation" };

  const created = await page.request.post(table, {
    headers,
    data: {
      member_id: SEOYEON,
      session: "2026-11",
      source_type: "other",
      presentation_order: 90,
      ...fields,
    },
  });
  expect(created.ok()).toBe(true);
  const id = ((await created.json()) as { id: string }[])[0]?.id ?? "";
  try {
    await run({
      id,
      read: async () => {
        const response = await page.request.get(
          `${table}?id=eq.${id}&select=title,avatar`,
          { headers },
        );
        const rows = (await response.json()) as {
          title: string;
          avatar: unknown;
        }[];
        return rows[0]!;
      },
    });
  } finally {
    await page.request.delete(`${table}?id=eq.${id}`, { headers });
  }
}

const faceField = (page: Page) =>
  page.getByRole("button", { name: /이달의 얼굴/ });
const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "이달의 얼굴 고르기" });

async function pick(page: Page, tab: string, option: string) {
  await dialog(page).getByRole("button", { name: tab, exact: true }).click();
  await dialog(page).getByRole("button", { name: option, exact: true }).click();
}

test("F16 직접 쓴 글의 수정 화면에서 얼굴을 바꾸고, 건드리지 않으면 그대로다", async ({
  page,
  checkScreen,
}) => {
  const title = "F16 얼굴 바꾸기";
  const doc = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "본문" }] }],
  };
  await withArticle(
    page,
    {
      title,
      content_type: "written",
      content_markdown: JSON.stringify(doc),
      content_html: "<p>본문</p>",
    },
    async ({ id, read }) => {
      const titleInput = page.getByPlaceholder("제목을 입력하세요");
      const save = page.getByRole("button", { name: "수정 완료" });

      // 얼굴이 없던 글은 건드리지 않고 저장하면 없는 그대로다
      await page.goto(`/write/${id}`);
      await expect(titleInput).toHaveValue(title);
      await expect(faceField(page)).toContainText("아직 고르지 않았어요");
      await save.click();
      await expect(page).toHaveURL("/");
      expect((await read()).avatar).toBeNull();

      // 기본 얼굴에서 시작하고, 취소하면 반영하지 않는다
      await page.goto(`/write/${id}`);
      await expect(titleInput).toHaveValue(title);
      await faceField(page).click();
      await dialog(page).getByRole("button", { name: "색·모양" }).click();
      await expect(
        dialog(page).getByRole("button", { name: "노랑", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await pick(page, "색·모양", "남색");
      await dialog(page).getByRole("button", { name: "취소" }).click();
      await expect(dialog(page)).toHaveCount(0);
      await expect(faceField(page)).toContainText("아직 고르지 않았어요");

      await faceField(page).click();
      await pick(page, "색·모양", "남색");
      await pick(page, "꾸미기", "비니");
      await checkScreen("직접 쓴 글 얼굴 고르기", false);
      await dialog(page).getByRole("button", { name: "완료" }).click();
      await checkScreen("직접 쓴 글 수정 화면", false);
      await save.click();
      await expect(page).toHaveURL("/");
      expect((await read()).avatar).toEqual({
        ...DEFAULT_FACE,
        color: "navy",
        extra: "beanie",
      });

      // 다시 열면 저장한 얼굴이 고르기에 들어 있다
      await page.goto(`/write/${id}`);
      await expect(titleInput).toHaveValue(title);
      await faceField(page).click();
      await dialog(page).getByRole("button", { name: "색·모양" }).click();
      await expect(
        dialog(page).getByRole("button", { name: "남색", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
    },
  );
});

test("F17 링크 글 수정 모달에서 제목과 얼굴을 함께 저장하고 기록에 바로 보인다", async ({
  page,
  checkScreen,
}) => {
  const face = { ...DEFAULT_FACE, color: "pink", eyes: "happy" };
  await withArticle(
    page,
    {
      title: "F17 링크 글",
      content_type: "url",
      source_url: "https://example.com/checkin/face",
      parse_status: "ok",
      content_markdown: "본문",
      avatar: face,
    },
    async ({ id, read }) => {
      await page.goto(`/2026/12/${id}`);
      await page.getByRole("button", { name: "글 수정" }).click();
      await expect(faceField(page)).toBeVisible();
      await faceField(page).click();
      await dialog(page).getByRole("button", { name: "색·모양" }).click();
      await expect(
        dialog(page).getByRole("button", { name: "분홍", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await pick(page, "색·모양", "남색");
      await checkScreen("링크 글 얼굴 고르기", false);
      await dialog(page).getByRole("button", { name: "완료" }).click();
      const form = page
        .locator("form")
        .filter({ has: page.getByRole("button", { name: "저장" }) });
      await form.getByRole("textbox").first().fill("F17 고친 링크 글");
      await checkScreen("링크 글 수정 모달", false);
      await form.getByRole("button", { name: "저장", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "회고 글 수정" }),
      ).toHaveCount(0);
      expect(await read()).toEqual({
        title: "F17 고친 링크 글",
        avatar: { ...face, color: "navy" },
      });

      // 새로고침 없이 카드의 얼굴이 바뀌어 있다
      await page.getByRole("link", { name: "닫기" }).click();
      const card = page
        .getByTestId("record-card")
        .filter({ hasText: "F17 고친 링크 글" });
      await expect(
        card.locator('path[fill="var(--color-emo-navy)"]'),
      ).toBeVisible();
    },
  );
});
