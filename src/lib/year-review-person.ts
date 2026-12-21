// 사람별 체크아웃 데이터를 만드는 규칙 (#328, 에픽 #307)
//
// 화면은 checkin_year_review_people.data(YearReviewPerson)를 읽는다. 이 파일은 그 값을 만드는 규칙이고,
// AI로 뽑는 부분(한 줄들·이어진 이야기·주제 대표 문장)은 scripts/year-review/person.ts가 부른 뒤 여기서 검사한다.
// 자주 쓴 말은 year-review-words.ts가 센다. Deno 스크립트도 import하므로 year-review*.ts 말고는 import하지 않는다.

import {
  isNoticePost,
  type YearReviewPerson,
  type YearReviewSourcePost,
} from "./year-review.ts";

// --- 글 모으기 -----------------------------------------------------------------------

const byCreated = (a: YearReviewSourcePost, b: YearReviewSourcePost) =>
  a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
// 모임 달 순서, 같은 달이면 올린 순서 (지난 달 글을 늦게 올리기도 한다)
const byMonth = (a: YearReviewSourcePost, b: YearReviewSourcePost) =>
  a.session.localeCompare(b.session) || byCreated(a, b);

/** 그 사람의 그해 글. 공지글과 제외 목록(같은 글 두 번 올림 등)은 빼고 모임 달 순서로 (V36과 같은 규칙) */
export function personPosts(
  posts: YearReviewSourcePost[],
  memberId: string,
  excludeIds: string[] = [],
): YearReviewSourcePost[] {
  return posts
    .filter(
      (p) =>
        p.memberId === memberId &&
        !isNoticePost(p.title) &&
        !excludeIds.includes(p.id),
    )
    .sort(byMonth);
}

// --- 올리기 전 검사 ----------------------------------------------------------------

/** 올리기 전 검사: 해·멤버·글 id가 맞는지, 나의 기록이 있는지 */
export function personProblems(
  person: YearReviewPerson,
  ctx: { year: number; memberIds: Set<string>; retroIds: Set<string> },
): string[] {
  const problems: string[] = [];
  const who = person.who || person.memberId;
  if (person.year !== ctx.year)
    problems.push(`${who}: year(${person.year})가 ${ctx.year}가 아니에요`);
  if (!ctx.memberIds.has(person.memberId))
    problems.push(`${who}: 멤버가 아닌 memberId ${person.memberId}`);
  const ids = new Set<string>();
  JSON.stringify(person, (k: string, v: unknown) => {
    if (k === "retroId" && typeof v === "string") ids.add(v);
    return v;
  });
  const unknown = [...ids].filter((id) => !ctx.retroIds.has(id));
  if (unknown.length)
    problems.push(
      `${who}: ${ctx.year}년 글이 아닌 retroId ${unknown.join(", ")}`,
    );
  if (!person.record?.length) problems.push(`${who}: 나의 기록이 없어요`);
  return problems;
}
