import { describe, expect, it } from "vitest";
import {
  computeYearStats,
  countChars,
  excerptInSource,
  fillTimelineHeadings,
  firstHeading,
  isGenericMonthTitle,
  isNoticePost,
  pickImages,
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

  it("V42 제외 목록의 글은 글 수·글자 수·댓글·반응에서 빠진다", () => {
    const keep = post({
      session: "2026-07",
      createdAt: "2026-08-08T01:33:00Z",
    });
    const dup = post({
      session: "2026-07",
      createdAt: "2026-08-08T01:56:00Z",
      content: "가나다라",
    });
    const r = computeYearStats({
      year: 2026,
      posts: [keep, dup],
      comments: [
        {
          id: "c9",
          retrospectiveId: dup.id,
          memberId: "m1",
          createdAt: "2026-08-09",
        },
      ],
      reactions: [{ targetType: "retrospective", targetId: dup.id }],
      excludeIds: [dup.id],
    });
    expect(r.stats.posts).toBe(1);
    expect(r.stats.chars).toBe(3);
    expect(r.stats.comments).toBe(0);
    expect(r.stats.reactions).toBe(0);
  });
});

describe("연말 결산 발췌·사진", () => {
  it("V43 발췌는 원문의 부분 문자열이어야 한다 (서식·공백은 무시, 문단을 이어 붙이거나 고치면 실패)", () => {
    const doc = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "거품기 아주 만족하면서 쓰고 있습니다~ 🍻" },
          ],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "-> 진지하게 퇴사" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "-> 강원도 속초 2박 3일 휴양" }],
        },
      ],
    });
    expect(
      excerptInSource("거품기 아주 만족하면서 쓰고 있습니다~ 🍻", doc),
    ).toBe(true);
    expect(excerptInSource("-> 진지하게 퇴사", doc)).toBe(true);
    expect(
      excerptInSource("진지하게 퇴사\n강원도 속초 2박 3일 휴양", doc),
    ).toBe(false);
    expect(excerptInSource("거품기 정말 만족", doc)).toBe(false);
    expect(excerptInSource("", doc)).toBe(false);
    const md =
      "## **이달의 요리**\n- 냉제육은 *정호영* 셰프 레시피를 따라했다.";
    expect(excerptInSource("냉제육은 정호영 셰프 레시피를 따라했다.", md)).toBe(
      true,
    );
  });

  it("V44 사진은 원문에 있는 http(s) 주소만, 노션 임시 주소는 빼고, 항목당 4장까지 담는다", () => {
    const urls = [1, 2, 3, 4, 5].map(
      (n) => `https://x.supabase.co/storage/v1/object/public/a/${n}.png`,
    );
    const notion =
      "https://file.notion.so/f/f/abc/1.jpg?table=block&expirationTimestamp=1";
    const s3 =
      "https://prod-files-secure.s3.us-west-2.amazonaws.com/a/b.png?X-Amz-Signature=abc";
    const content = [...urls, notion, s3, "/_astro/01.webp"]
      .map((u) => `![](${u})`)
      .join("\n");
    expect(
      pickImages(
        [
          notion,
          urls[0]!,
          "/_astro/01.webp",
          s3,
          "https://other.invalid/z.png",
        ],
        content,
      ),
    ).toEqual([urls[0]]);
    expect(pickImages(urls, content)).toEqual(urls.slice(0, 4));
  });
});

describe("연말 결산 열한 달 제목", () => {
  it("V55 'N월 회고'뿐인 제목은 첫 소제목을 같이 담고, 그 밖의 제목은 소제목을 담지 않는다", () => {
    const heading = JSON.stringify({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "머리말" }] },
        {
          type: "heading",
          content: [
            { type: "text", text: "월동 " },
            { type: "text", text: "준비" },
          ],
        },
      ],
    });
    expect(firstHeading(heading)).toBe("월동 준비");
    expect(firstHeading("본문\n\n## 가을 이야기\n끝")).toBe("가을 이야기");
    expect(firstHeading("# 10월 회고\n## 진짜 소제목")).toBe("진짜 소제목");
    expect(firstHeading("소제목이 없는 글")).toBeNull();
    expect(isGenericMonthTitle("10월 회고")).toBe(true);
    expect(isGenericMonthTitle(" 2026년 11월 회고 ")).toBe(true);
    expect(isGenericMonthTitle("짝사랑")).toBe(false);

    const base = {
      memberId: "m1",
      nickname: "원",
      createdAt: "2026-01-01T00:00:00Z",
    };
    const { timeline } = computeYearStats({
      year: 2026,
      posts: [
        {
          ...base,
          id: "a",
          title: "10월 회고",
          session: "2026-10",
          content: heading,
        },
        {
          ...base,
          id: "b",
          title: "짝사랑",
          session: "2026-11",
          content: heading,
        },
      ],
      comments: [],
      reactions: [],
    });
    expect(timeline[0]!.cells).toEqual([
      { retroId: "a", title: "10월 회고", heading: "월동 준비" },
      { retroId: "b", title: "짝사랑" },
    ]);
  });
});

describe("연말 결산 소제목만 채우기", () => {
  const review = {
    awards: [{ id: "keep", winners: ["원"] }],
    timeline: [
      {
        who: "원",
        cells: [
          { retroId: "a", title: "10월 회고" },
          { retroId: "b", title: "짝사랑" },
          null,
          { retroId: "c", title: "11월 회고", heading: "손으로 고친 제목" },
          { retroId: "d", title: "12월 회고" },
          { retroId: "e", title: "2026년 9월 회고" },
        ],
      },
    ],
  };
  const contents = new Map([
    ["a", "## 월동 준비\n본문"],
    ["b", "## 쓰지 않을 소제목"],
    ["c", "## 덮어쓰면 안 되는 소제목"],
    ["e", "소제목이 없는 글"],
  ]);

  it("V59 'N월 회고'뿐인 제목의 칸에만 첫 소제목을 더하고 나머지는 그대로 둔다", () => {
    const result = fillTimelineHeadings(review, contents);
    expect(result.data.timeline[0]!.cells).toEqual([
      { retroId: "a", title: "10월 회고", heading: "월동 준비" },
      { retroId: "b", title: "짝사랑" },
      null,
      { retroId: "c", title: "11월 회고", heading: "손으로 고친 제목" },
      { retroId: "d", title: "12월 회고" },
      { retroId: "e", title: "2026년 9월 회고" },
    ]);
    expect(result.data.awards).toBe(review.awards);
    expect(result.filled).toBe(1);
    expect(review.timeline[0]!.cells[0]).toEqual({
      retroId: "a",
      title: "10월 회고",
    });
  });

  it("V59 마크다운 소제목의 굵게·기울임 기호는 지우고 글자만 쓴다", () => {
    expect(firstHeading("## **올해가 끝나기 전에?**\n본문")).toBe(
      "올해가 끝나기 전에?",
    );
    expect(firstHeading("### _가을_ 이야기 `코드`")).toBe("가을 이야기 코드");
  });

  it("V59 글을 찾지 못한 칸은 그대로 두고 알린다. 소제목이 없는 글은 알리지 않는다", () => {
    const result = fillTimelineHeadings(review, contents);
    expect(result.missing).toEqual(["d"]);
  });
});
