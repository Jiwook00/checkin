import type { Page } from "@playwright/test";
import type { VotePoll, VoteResponse } from "../src/types";
import type { YearReviewData } from "../src/lib/year-review";
import { expect, test } from "./screen";

const review: YearReviewData = {
  year: 2026,
  people: ["도토리"],
  stats: {
    meetings: 1,
    posts: 1,
    members: 1,
    chars: 100,
    comments: 0,
    reactions: 0,
    engagementSince: "2026-04",
    firstPoster: { who: [], count: 0 },
  },
  months: [{ month: 1, posts: 1 }],
  timeline: [],
  shelves: [],
  questions: [],
  themes: [],
  awards: [],
  plans: [],
};

const poll: VotePoll = {
  id: "00000000-0000-4000-d000-000000000315",
  type: "offline",
  location: "서울 어딘가 (끝나고 회식)",
  date_from: "2027-01-02",
  date_to: "2027-01-16",
  dates: ["2027-01-02", "2027-01-09", "2027-01-16"],
  time_weekday: null,
  time_start: "14:00",
  time_end: "18:00",
  vote_deadline: "2026-12-18",
  session: "2026-12",
  year: 2027,
  month: 1,
  status: "open",
  confirmed_date: null,
  confirmed_time: null,
  meeting_url: null,
  meeting_password: null,
  discord_event_id: null,
  discord_event_error: null,
  discord_event_synced_at: null,
  created_at: "2026-12-10T00:00:00Z",
  updated_at: "2026-12-10T00:00:00Z",
};

const location = poll.location!;
const minjiVote: VoteResponse = {
  id: "00000000-0000-4000-d001-000000000315",
  poll_id: poll.id,
  member_id: "00000000-0000-4000-a000-000000000002",
  selected_dates: [{ date: "2027-01-09", hours: [14] }],
  cannot_attend: false,
  created_at: poll.created_at,
  updated_at: poll.updated_at,
};

async function openEnding(page: Page, now = "2026-12-12T00:00:00+09:00") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/rest/v1/checkin_year_reviews?*", (route) =>
    route.fulfill({ json: [{ data: review }] }),
  );
  await page.goto("/checkout/2026");
  await page.getByRole("button", { name: "민지", exact: true }).click();
  // 입장 화면(#314)을 지난다. 움직임 줄이기라 누르면 바로 페이지다
  await page.getByRole("button", { name: "체크아웃 하기" }).click();
  await expect(
    page.getByRole("heading", { name: "2026년의 마지막 장이에요" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "2027년 1월, 다시 체크인" }),
  ).toHaveCount(0);
  await page.clock.setFixedTime(new Date(now));
  await page.getByRole("button", { name: "다음 장 넘기기" }).click();
  const heading = page.getByRole("heading", {
    name: "2027년 1월, 다시 체크인",
  });
  await expect(heading).toBeFocused();
}

for (const voted of [false, true]) {
  test(`#315 열린 1월 투표에서 ${voted ? "투표를 바꾸러" : "투표하러"} 간다`, async ({
    page,
    checkScreen,
  }, info) => {
    await page.route("**/rest/v1/checkin_vote_polls?*", (route) =>
      route.fulfill({ json: [poll] }),
    );
    await page.route("**/rest/v1/checkin_vote_responses?*", (route) => {
      const params = new URL(route.request().url()).searchParams;
      expect(params.get("poll_id")).toBe(`eq.${poll.id}`);
      if (params.get("member_id")) {
        expect(params.get("member_id")).toBe(`eq.${minjiVote.member_id}`);
      }
      return route.fulfill({ json: voted ? [minjiVote] : [] });
    });

    await openEnding(page);
    const link = page.getByRole("link", {
      name: voted ? "투표했어요 · 바꾸러 가기" : "날짜 투표하러 가기",
    });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByText(location, { exact: true })).toBeVisible();
    await expect(page.getByText("회식도 있어요")).toBeVisible();
    const choices = page.getByRole("list", { name: "후보 날짜" });
    await expect(choices.getByRole("listitem")).toHaveText([
      /1월 2일 토.*1\/2 토/,
      /1월 9일 토.*1\/9 토/,
      /1월 16일 토.*1\/16 토/,
    ]);
    await expect(page.getByText("투표 마감 12월 18일 · D-6")).toBeVisible();
    const ending = page.getByRole("region", {
      name: "2027년 1월, 다시 체크인",
    });
    expect(
      await ending.evaluate((el) => el.getAnimations({ subtree: true }).length),
    ).toBe(0);
    await link.scrollIntoViewIfNeeded();
    await checkScreen(
      `checkout-invitation-${voted ? "voted" : "open"}-${info.project.name}`,
      false,
    );

    if (info.project.name === "390px" && !voted) {
      await page.setViewportSize({ width: 360, height: 800 });
      await checkScreen("checkout-invitation-open-360px", false);
    }
    await link.click();
    await expect(page).toHaveURL("/vote");
    await expect(
      page.getByRole("heading", { name: "1월 모임 날을 고르고 있어요" }),
    ).toBeVisible();
  });
}

test("#315 다른 달 투표가 열려도 확정된 1월 날짜를 보여 준다", async ({
  page,
  checkScreen,
}, info) => {
  await page.route("**/rest/v1/checkin_vote_polls?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (!params.has("year"))
      return route.fulfill({ json: [{ ...poll, month: 2 }] });
    expect(params.get("year")).toBe("eq.2027");
    expect(params.get("month")).toBe("eq.1");
    return route.fulfill({
      json: [{ ...poll, status: "confirmed", confirmed_date: "2027-01-09" }],
    });
  });
  await openEnding(page);
  await expect(
    page.getByRole("heading", { name: "1월 9일, 다시 체크인" }),
  ).toBeVisible();
  await expect(page.getByText(location, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /투표/ })).toHaveCount(0);
  await checkScreen(`checkout-invitation-closed-${info.project.name}`, false);
});

test("#315 서울에서 마감일이 지나면 날짜 확정 대기 안내를 보여 준다", async ({
  page,
}) => {
  await page.route("**/rest/v1/checkin_vote_polls?*", (route) =>
    route.fulfill({ json: [poll] }),
  );
  await openEnding(page, "2026-12-18T15:00:00Z");
  await expect(page.getByText("투표가 마감됐어요")).toBeVisible();
  await expect(page.getByText("날짜를 정하는 중이에요")).toBeVisible();
  await expect(page.getByRole("link", { name: /투표/ })).toHaveCount(0);
});

for (const failedRead of ["투표", "내 응답"]) {
  test(`#315 ${failedRead} 조회가 실패하면 초대장만 숨긴다`, async ({
    page,
  }) => {
    const request =
      failedRead === "투표" ? "checkin_vote_polls" : "checkin_vote_responses";
    if (failedRead === "내 응답") {
      await page.route("**/rest/v1/checkin_vote_polls?*", (route) =>
        route.fulfill({ json: [poll] }),
      );
    }
    await page.route(`**/rest/v1/${request}?*`, (route) =>
      route.fulfill({ status: 400, json: { message: "fixture read error" } }),
    );
    const failed = page.waitForResponse(
      (response) =>
        response.url().includes(`/rest/v1/${request}?`) &&
        response.status() === 400,
    );
    await openEnding(page);
    await failed;
    await expect(page.getByText("INVITATION · 오프라인")).toHaveCount(0);
  });
}
