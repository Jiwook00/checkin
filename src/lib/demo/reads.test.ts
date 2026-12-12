import { afterEach, expect, it, vi } from "vitest";
import { DEMO_ANNOUNCEMENT } from "../../demo/announcement";
import { DEMO_COMMENTS } from "../../demo/comments";
import { DEMO_ENGAGEMENT } from "../../demo/engagement";
import { DEMO_MEMBERS } from "../../demo/members";
import { DEMO_POLLS, DEMO_VOTE_RESPONSES } from "../../demo/polls";
import { DEMO_REACTIONS } from "../../demo/reactions";
import {
  DEMO_RETROSPECTIVES,
  DEMO_RETROSPECTIVE_BODIES,
} from "../../demo/retrospectives";
import { DEMO_SESSION_QUESTIONS } from "../../demo/session-questions";
import { fetchActiveAnnouncement } from "../announcements";
import { fetchComments } from "../comments";
import { fetchReactions } from "../reactions";
import { fetchReceivedComments } from "../received-comments";
import {
  fetchRetrospectiveBody,
  fetchRetrospectiveEngagement,
  fetchRetrospectiveList,
} from "../retrospectives";
import { fetchSessionQuestions } from "../session-questions";
import { supabase } from "../supabase";
import { buildVoteDates } from "../vote-dates";
import {
  getActivePoll,
  getConfirmedPolls,
  getMemberInfo,
  getPendingPolls,
  getTotalMemberCount,
  getVoteResponses,
} from "../vote";

vi.mock("./mode", () => ({ IS_DEMO: true }));
vi.mock("../supabase", () => ({ supabase: { from: vi.fn() } }));

afterEach(() => expect(supabase.from).not.toHaveBeenCalled());

it("D2 기록 목록·본문·참여 신호·댓글·반응을 예시 데이터로 읽는다", async () => {
  const comment = DEMO_COMMENTS.find((comment) =>
    DEMO_REACTIONS.some((reaction) => reaction.target_id === comment.id),
  )!;
  const id = comment.retrospective_id;
  await expect(fetchRetrospectiveList()).resolves.toEqual(DEMO_RETROSPECTIVES);
  await expect(fetchRetrospectiveEngagement()).resolves.toMatchObject({
    data: DEMO_ENGAGEMENT,
    error: null,
  });
  await expect(fetchRetrospectiveBody(id)).resolves.toEqual(
    DEMO_RETROSPECTIVE_BODIES[id],
  );
  await expect(fetchRetrospectiveBody("missing")).rejects.toThrow(
    "글을 찾을 수 없어요.",
  );
  await expect(fetchComments(id)).resolves.toEqual(
    DEMO_COMMENTS.filter((comment) => comment.retrospective_id === id),
  );
  await expect(fetchReactions([id, comment.id])).resolves.toEqual(
    DEMO_REACTIONS.filter(
      (reaction) =>
        reaction.target_id === id || reaction.target_id === comment.id,
    ),
  );
});

it("D2 일정과 응답, 멤버 수와 이름을 예시 데이터로 읽는다", async () => {
  const open = DEMO_POLLS.find((poll) => poll.status === "open")!;
  await expect(getActivePoll()).resolves.toEqual(open);
  await expect(getConfirmedPolls()).resolves.toMatchObject(
    DEMO_POLLS.filter((poll) => poll.status === "confirmed").map((poll) => ({
      year: poll.year,
      month: poll.month,
      status: poll.status,
    })),
  );
  await expect(getPendingPolls()).resolves.toMatchObject([
    { year: open.year, month: open.month, status: open.status },
  ]);
  const dates = buildVoteDates(open.date_from, open.date_to, open.dates);
  await expect(getVoteResponses(open.id, dates)).resolves.toEqual(
    DEMO_VOTE_RESPONSES,
  );
  await expect(getVoteResponses("missing", [])).resolves.toEqual([]);
  await expect(getTotalMemberCount()).resolves.toBe(5);
  await expect(getMemberInfo()).resolves.toEqual(
    Object.fromEntries(
      DEMO_MEMBERS.map(({ id, nickname, avatar_url }) => [
        id,
        { nickname, avatarUrl: avatar_url },
      ]),
    ),
  );
});

it("D2 공지·공통 질문과 내 글에 남이 쓴 최신 댓글 3개를 예시 데이터로 읽는다", async () => {
  await expect(fetchActiveAnnouncement()).resolves.toMatchObject({
    data: DEMO_ANNOUNCEMENT,
    error: null,
  });
  await expect(fetchSessionQuestions()).resolves.toEqual(
    DEMO_SESSION_QUESTIONS,
  );

  const memberId = DEMO_MEMBERS[0].id;
  const articles = DEMO_RETROSPECTIVES.filter(
    (row) => row.member_id === memberId,
  );
  const received = await fetchReceivedComments(memberId);
  const latest = DEMO_COMMENTS.filter(
    (row) =>
      row.member_id !== memberId &&
      articles.some((article) => article.id === row.retrospective_id),
  )
    .slice(-3)
    .reverse();
  expect(received.map(({ id }) => id)).toEqual(latest.map(({ id }) => id));
  for (const comment of received) {
    const article = articles.find(({ id }) => id === comment.retrospective_id)!;
    expect(comment.checkin_retrospectives).toEqual({
      member_id: memberId,
      session: article.session,
      title: article.title,
    });
  }
  await expect(fetchReceivedComments("missing")).resolves.toEqual([]);
});
