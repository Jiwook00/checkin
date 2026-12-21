// 둘러보기(/demo) 체크아웃 (#371, V144). 예시 글(retrospectives.ts)에서 사람마다 지어낸 체크아웃을 만든다.
// 실제 멤버 데이터는 읽지 않는다 (ADR 0017). 기록 이름은 지어낸 것이다
import type { YearReviewRow } from "../lib/year-review-query";
import type { YearReviewPerson } from "../lib/year-review";
import { DEMO_MEMBERS } from "./members";
import {
  DEMO_RETROSPECTIVE_BODIES,
  DEMO_RETROSPECTIVES,
} from "./retrospectives";

const YEAR = 2026;

const RECORDS: Record<string, { name: string; reason: string }> = {
  도토리: { name: "빈칸 없는 달력", reason: "모임마다 빠짐없이 글을 올렸다" },
  새벽코더: {
    name: "새벽의 커밋",
    reason: "글마다 밤늦게 고친 이야기가 있었다",
  },
  민트: { name: "산책하는 사람", reason: "걷다가 떠오른 생각을 자주 적었다" },
  구름: { name: "느린 기록", reason: "한 달을 천천히 돌아보는 글을 썼다" },
  라떼: { name: "카페 지도", reason: "글마다 다녀온 카페가 하나씩 있었다" },
};

const firstLine = (markdown: string) =>
  markdown
    .split("\n")
    .map((line) => line.replace(/^[#>*\-\s]+/, "").trim())
    .find((line) => line.length >= 8) ?? null;

function person(memberId: string, who: string): YearReviewPerson {
  const posts = DEMO_RETROSPECTIVES.filter(
    // 체크아웃은 1~11월 세션(11번 모임)만 센다
    (r) =>
      r.member_id === memberId &&
      r.session >= `${YEAR}-01` &&
      r.session <= `${YEAR}-11`,
  ).sort((a, b) => a.session.localeCompare(b.session));
  const monthOf = (session: string) => Number(session.slice(5, 7));
  const body = (id: string) =>
    DEMO_RETROSPECTIVE_BODIES[id]?.content_markdown ?? "";
  const months = [...new Set(posts.map((r) => monthOf(r.session)))];
  const [first] = posts;
  const firstText = first ? firstLine(body(first.id)) : null;
  const record = RECORDS[who];
  return {
    year: YEAR,
    memberId,
    who,
    first:
      first && firstText
        ? {
            month: monthOf(first.session),
            retroId: first.id,
            title: first.title,
            text: firstText,
          }
        : null,
    numbers: {
      posts: posts.length,
      chars: posts.reduce(
        (n, r) => n + body(r.id).replace(/\s/g, "").length,
        0,
      ),
      months,
      meetings: 11,
    },
    standout: { firsts: null, comments: null },
    words: null,
    themes: [],
    lines: months.map((month) => {
      const post = posts.find((r) => monthOf(r.session) === month)!;
      return {
        month,
        retroId: post.id,
        text: post.title,
        source: "title" as const,
      };
    }),
    stories: [],
    overlap: [],
    record: record ? [record] : null,
  };
}

export const DEMO_CHECKOUT_PEOPLE: YearReviewPerson[] = DEMO_MEMBERS.map(
  ({ id, nickname }) => person(id, nickname),
).filter((p) => p.numbers.months.length > 0);

export const DEMO_CHECKOUT_ROWS: YearReviewRow[] = DEMO_CHECKOUT_PEOPLE.map(
  ({ memberId, who, record }) => ({ memberId, who, record: record ?? [] }),
);
