import { describe, expect, it } from "vitest";
import {
  computeYearStats,
  countChars,
  isNoticePost,
  retroPlainText,
  statAwards,
  type YearReviewSourcePost,
} from "./year-review";

let seq = 0;
function post(p: Partial<YearReviewSourcePost>): YearReviewSourcePost {
  seq += 1;
  return {
    id: `p${seq}`,
    memberId: "m1",
    nickname: "대니",
    title: `글 ${seq}`,
    session: "2026-01",
    createdAt: `2026-02-0${seq % 9}T00:00:00Z`,
    content: "가나다",
    ...p,
  };
}

const tiptap = JSON.stringify({
  type: "doc",
  content: [
    { type: "heading", content: [{ type: "text", text: "제목 하나" }] },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "본문 " },
        { type: "text", text: "둘", marks: [{ type: "bold" }] },
      ],
    },
    { type: "image", attrs: { src: "https://example.invalid/a.png" } },
    { type: "paragraph" },
  ],
});

describe("연말 결산 숫자", () => {
  it("V36 공지글은 글 수·글자 수·달별 글 수·먼저 올린 사람·댓글 수에서 빠진다", () => {
    const notice = post({
      title: "<임시 공지글> 디스코드 들어오세요",
      session: "2026-02",
      createdAt: "2026-03-01T00:00:00Z",
      content: "공지공지공지",
    });
    const normal = post({
      memberId: "m2",
      nickname: "벨라",
      session: "2026-02",
      createdAt: "2026-03-02T00:00:00Z",
      content: "가나",
    });
    const r = computeYearStats({
      year: 2026,
      posts: [notice, normal],
      comments: [
        {
          id: "c1",
          retrospectiveId: notice.id,
          memberId: "m1",
          createdAt: "2026-08-01",
        },
        {
          id: "c2",
          retrospectiveId: normal.id,
          memberId: "m1",
          createdAt: "2026-08-02",
        },
      ],
      reactions: [
        { targetType: "retrospective", targetId: notice.id },
        { targetType: "retrospective", targetId: normal.id },
      ],
    });
    expect(isNoticePost(notice.title)).toBe(true);
    expect(r.stats.posts).toBe(1);
    expect(r.stats.chars).toBe(2);
    expect(r.stats.comments).toBe(1);
    expect(r.stats.reactions).toBe(1);
    expect(r.months).toEqual([{ month: 2, posts: 1 }]);
    expect(r.stats.firstPoster).toEqual({ who: ["벨라"], count: 1 });
  });

  it("V37 같은 사람이 같은 달에 2편을 올리면 글은 2편, 모임과 그 사람의 참여 달은 1번이다", () => {
    const r = computeYearStats({
      year: 2026,
      posts: [
        post({ session: "2026-07", createdAt: "2026-08-01T00:00:00Z" }),
        post({ session: "2026-07", createdAt: "2026-08-02T00:00:00Z" }),
      ],
      comments: [],
      reactions: [],
    });
    expect(r.stats.posts).toBe(2);
    expect(r.stats.meetings).toBe(1);
    expect(r.months).toEqual([{ month: 7, posts: 2 }]);
    expect(r.members[0]).toMatchObject({ who: "대니", posts: 2, months: 1 });
    expect(r.timeline[0]?.cells).toHaveLength(1);
  });

  it("V38 빈 본문 글은 글 수에 들어가고 글자 수는 0이다", () => {
    const r = computeYearStats({
      year: 2026,
      posts: [post({ content: "" }), post({ content: "   \n" })],
      comments: [],
      reactions: [],
    });
    expect(r.stats.posts).toBe(2);
    expect(r.stats.chars).toBe(0);
  });

  it("V39 글자 수는 공백을 빼고 세며, tiptap JSON과 마크다운의 기호·사진 주소는 세지 않는다", () => {
    expect(countChars(retroPlainText(tiptap))).toBe("제목하나본문둘".length);
    const md =
      "## **제목**\n- 항목 [링크](https://a.invalid)\n![사진](https://b.invalid/x.png)\n> 인용";
    expect(countChars(retroPlainText(md))).toBe("제목항목링크인용".length);
  });

  it("V40 달마다 가장 먼저 올린 사람을 세고(동점이면 먼저 글을 올린 순), 다른 해 글은 빼고, 빈 달도 달별 글 수에 0으로 남긴다", () => {
    const r = computeYearStats({
      year: 2026,
      posts: [
        post({ session: "2025-12", createdAt: "2026-01-01T00:00:00Z" }),
        post({ session: "2026-01", createdAt: "2026-02-02T00:00:00Z" }),
        post({
          memberId: "m2",
          nickname: "벨라",
          session: "2026-01",
          createdAt: "2026-02-01T00:00:00Z",
        }),
        post({ session: "2026-03", createdAt: "2026-04-01T00:00:00Z" }),
      ],
      comments: [],
      reactions: [],
    });
    expect(r.stats.posts).toBe(3);
    expect(r.stats.members).toBe(2);
    expect(r.months).toEqual([
      { month: 1, posts: 2 },
      { month: 2, posts: 0 },
      { month: 3, posts: 1 },
    ]);
    expect(r.stats.firstPoster).toEqual({ who: ["벨라", "대니"], count: 1 });
  });

  it("V41 어워드는 동점이면 모두 받고, 한 줄의 미학은 3편 이상 쓴 사람 중 평균 글자가 가장 적은 사람이다", () => {
    const m = (who: string, posts: number, chars: number, months = posts) => ({
      who,
      posts,
      months,
      chars,
      comments: 0,
      firsts: 0,
    });
    const awards = statAwards(
      [
        m("대니", 10, 16000),
        m("벨라", 10, 12000),
        m("매드", 4, 212),
        m("케이트", 2, 10),
      ],
      11,
    );
    const byId = Object.fromEntries(awards.map((a) => [a.id, a]));
    expect(byId.calendar).toMatchObject({
      winners: ["대니", "벨라"],
      stat: "11번 중 10번",
    });
    expect(byId.short).toMatchObject({
      winners: ["매드"],
      stat: "4편 평균 53자",
    });
  });
});
