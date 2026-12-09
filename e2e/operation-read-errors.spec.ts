import { expect, test, type Page } from "@playwright/test";
import type { VotePoll } from "../src/types";
import { mockReleases } from "./screen";

const articleId = "00000000-0000-4000-b000-000000000003";

const rest = (table: string) => `**/rest/v1/checkin_${table}*`;
const failed = { status: 400, json: { message: "테스트 요청 실패" } };

async function login(page: Page, path: string, name = "민지") {
  await page.goto(path);
  await page.getByRole("button", { name, exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
});

test.afterEach(async ({ page }, info) => {
  if (info.status !== "passed") return;
  const path = info.outputPath("error.png");
  await page.screenshot({ path });
  await info.attach("오류 화면", { path, contentType: "image/png" });
});

test("#169 OAuth 로그인 오류가 로그인 화면에 보인다", async ({ page }) => {
  // SDK는 평소 authorize 주소로 이동한다. 반환 오류만 주입한다.
  await page.route("**/src/lib/supabase.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `${await response.text()}
        supabase.auth.signInWithOAuth = async () => ({ error: new Error("OAuth failed") });
      `,
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Google로 로그인" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.",
  );
  expect(
    await page.evaluate(() => sessionStorage.getItem("checkin.oauthReturnUrl")),
  ).toBeNull();
});

test("#169 로그아웃 오류가 보이고 현재 화면에 남는다", async ({ page }) => {
  await mockReleases(page);
  await page.route("**/auth/v1/logout?*", (route) => route.fulfill(failed));
  await login(page, "/updates");
  const mobileMenu = page.getByRole("button", { name: "메뉴 열기" });
  await expect(
    mobileMenu
      .or(page.getByRole("button", { name: "계정 메뉴" }))
      .filter({ visible: true }),
  ).toBeVisible();
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  else await page.getByRole("button", { name: "계정 메뉴" }).click();
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "로그아웃하지 못했어요. 다시 시도해 주세요.",
  );
  await expect(page).toHaveURL("/updates");
});

for (const { response, message } of [
  {
    response: failed,
    message: "접근 권한을 확인하지 못했어요. 다시 로그인해 주세요.",
  },
  {
    response: { status: 200, json: null },
    message: "접근 권한이 없는 계정입니다.",
  },
]) {
  test(`#169 화이트리스트 확인 결과: ${message}`, async ({ page }) => {
    await page.route(rest("allowed_members"), (route) =>
      route.fulfill(response),
    );
    await login(page, "/photos");
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Google로 로그인" }),
    ).toBeVisible();
  });
}

const readFailures = [
  {
    name: "글 목록",
    url: rest("retrospectives"),
    path: "/",
    message: "글 목록을 불러오지 못했어요.",
  },
  {
    name: "글 참여 집계",
    url: rest("retrospective_engagement"),
    path: "/",
    message: "글의 반응과 댓글 수를 불러오지 못했어요.",
  },
  {
    name: "공지",
    url: rest("announcements"),
    path: "/",
    message: "공지를 불러오지 못했어요.",
  },
  {
    name: "사진",
    url: "**/storage/v1/object/list/checkin-images",
    path: "/photos",
    message: "사진을 불러오지 못했어요.",
    empty: "아직 사진이 없어요.",
  },
  {
    name: "진행 중인 일정",
    url: /\/rest\/v1\/checkin_vote_polls\?.*status=eq\.open/,
    path: "/vote",
    message: "일정을 불러오지 못했어요.",
  },
  {
    name: "가장 최근 확정 일정",
    url: /\/rest\/v1\/checkin_vote_polls\?.*status=eq\.confirmed.*limit=1/,
    path: "/vote",
    message: "일정을 불러오지 못했어요.",
  },
  {
    name: "기록의 일정",
    url: /\/rest\/v1\/checkin_vote_polls\?.*status=in\./,
    path: "/",
    message: "모임 일정을 불러오지 못했어요.",
  },
  {
    name: "기록의 확정 일정",
    url: /\/rest\/v1\/checkin_vote_polls\?.*select=year.*status=eq\.confirmed/,
    path: "/",
    message: "모임 일정을 불러오지 못했어요.",
  },
  {
    name: "투표 응답",
    url: rest("vote_responses"),
    path: "/vote",
    message: "데이터를 불러오지 못했어요. 새로고침해주세요.",
  },
  {
    name: "투표 참여자 수",
    url: /\/rest\/v1\/checkin_members\?select=(\*|%2A)$/,
    path: "/vote",
    message: "데이터를 불러오지 못했어요. 새로고침해주세요.",
  },
  {
    name: "투표 참여자",
    url: /\/rest\/v1\/checkin_members\?select=id/,
    path: "/vote",
    message: "데이터를 불러오지 못했어요. 새로고침해주세요.",
  },
  {
    name: "공통 질문",
    url: rest("session_questions"),
    path: "/write",
    message: "공통 질문을 불러오지 못했어요.",
  },
  {
    name: "리마인더 대상",
    url: /\/rest\/v1\/checkin_members\?select=id.*order=nickname/,
    path: "/admin/reminders",
    message: "리마인더 멤버를 불러오지 못했어요.",
    admin: true,
  },
  {
    name: "리마인더 초안",
    url: rest("reminder_drafts"),
    path: "/admin/reminders",
    message: "리마인더 초안을 불러오지 못했어요.",
    admin: true,
  },
  {
    name: "편집할 글",
    url: /\/rest\/v1\/checkin_retrospectives\?.*select=title/,
    path: `/write/${articleId}`,
    message: "수정할 글을 불러오지 못했어요.",
    empty: "불러오는 중...",
  },
];

for (const { name, url, path, message, admin, empty } of readFailures) {
  test(`#169 ${name} 조회 오류가 보인다`, async ({ page }) => {
    await page.route(url, (route) => route.fulfill(failed));
    if (name === "가장 최근 확정 일정") {
      await page.route(
        /\/rest\/v1\/checkin_vote_polls\?.*status=eq\.open/,
        (route) => route.fulfill({ status: 200, json: null }),
      );
    }
    await login(page, path, admin ? "관리자" : "민지");
    await expect(
      page.getByRole("alert").filter({ hasText: message }),
    ).toBeVisible();
    if (empty)
      await expect(page.getByText(empty, { exact: true })).toHaveCount(0);
    if (name === "편집할 글")
      await expect(
        page.getByRole("button", { name: "수정 완료" }),
      ).toBeDisabled();
  });
}

test("#169 투표 저장 후 집계 조회 실패를 알려준다", async ({ page }) => {
  let saved = false;
  await page.route(rest("vote_responses"), async (route) => {
    if (route.request().method() === "POST") {
      saved = true;
      await route.fulfill({ status: 201 });
    } else if (saved) {
      await route.fulfill(failed);
    } else {
      await route.fallback();
    }
  });
  await login(page, "/vote", "서연");
  await page.getByRole("button", { name: /^9\s+\d+명$/ }).click();
  await page.getByRole("button", { name: "21:00", exact: true }).click();
  const done = page.getByRole("button", { name: "완료", exact: true });
  if (await done.isVisible()) await done.click();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "응답은 저장했지만 득표 현황을 불러오지 못했어요.",
  );
});

test("#169 확정 일정의 디스코드 이벤트 조회 오류가 보인다", async ({
  page,
}) => {
  await page.route(
    /\/rest\/v1\/checkin_vote_polls\?.*status=eq\.open/,
    async (route) => {
      const response = await route.fetch();
      const [poll]: VotePoll[] = await response.json();
      if (!poll) throw new Error("열린 시드 투표가 없어요.");
      await route.fulfill({
        response,
        json: [
          {
            ...poll,
            status: "confirmed",
            confirmed_date: "2026-12-09",
            confirmed_time: "21:00:00",
          },
        ],
      });
    },
  );
  await page.route(
    /\/rest\/v1\/checkin_vote_polls\?.*select=discord_event_id/,
    (route) => route.fulfill(failed),
  );
  await login(page, "/vote", "관리자");
  await expect(page.getByRole("alert")).toContainText(
    "디스코드 이벤트를 불러오지 못했어요.",
  );
  await expect(page.getByRole("button", { name: "다시 시도" })).toHaveCount(0);
});
