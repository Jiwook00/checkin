// 사람별 체크아웃 데이터를 만드는 규칙 (#328, 에픽 #307)
//
// 화면은 checkin_year_review_people.data(YearReviewPerson)를 읽는다. 이 파일은 그 값을 만드는 규칙이고,
// AI로 뽑는 부분(한 줄들·이어진 이야기·주제 대표 문장)은 scripts/year-review/person.ts가 부른 뒤 여기서 검사한다.
// 자주 쓴 말은 year-review-words.ts가 센다. Deno 스크립트도 import하므로 year-review*.ts 말고는 import하지 않는다.

import {
  excerptInSource,
  isNoticePost,
  retroPlainText,
  type YearReviewPerson,
  type YearReviewSentence,
  type YearReviewSourcePost,
} from "./year-review.ts";
import {
  QUOTE_MAX,
  charLength as len,
  sentences,
  squashSpaces,
} from "./year-review-words.ts";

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

// --- 본문과 첫 문장 ------------------------------------------------------------------

type QuestionOf = (month: number) => string | null;
const noQuestion: QuestionOf = () => null;
const monthOf = (p: { session: string }) => Number(p.session.slice(5, 7));

const bigrams = (s: string) => {
  const t = s.replace(/[^가-힣A-Za-z0-9]/g, "");
  return new Set([...t].slice(1).map((c, i) => t[i] + c));
};

/** 공통 질문을 옮겨 적은 줄인가 (글쓴이의 말이 아니다) */
export function isQuestionLine(line: string, question: string | null): boolean {
  if (!question) return false;
  const a = bigrams(line);
  const b = bigrams(question);
  if (a.size < 3 || !b.size) return false;
  const shared = [...a].filter((x) => b.has(x)).length;
  return shared / Math.min(a.size, b.size) >= 0.7;
}

/** 글쓴이가 쓴 글자: 본문에서 공통 질문 줄을 뺀다 */
export function ownText(content: string, question: string | null = null) {
  // <details> 같은 HTML 태그는 글자가 아니다
  return retroPlainText(content.replace(/<\/?[a-zA-Z][^>]*>/g, ""))
    .split("\n")
    .filter((line) => !isQuestionLine(line, question))
    .join("\n")
    .trim();
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

/** 본문의 줄. 소제목·사진·구분선은 빼고, 마크다운 기호는 지운다 */
function bodyLines(content: string): string[] {
  const trimmed = content.trim();
  if (trimmed.startsWith('{"type":"doc"')) {
    try {
      const out: string[] = [];
      const walk = (node: unknown) => {
        if (!isRecord(node) || node.type === "heading" || node.type === "image")
          return;
        if (node.type === "paragraph") {
          out.push(
            ...retroPlainText(
              JSON.stringify({ type: "doc", content: [node] }),
            ).split("\n"),
          );
          return;
        }
        for (const c of Array.isArray(node.content) ? node.content : [])
          walk(c);
      };
      walk(JSON.parse(trimmed));
      return out.map(squashSpaces).filter(Boolean);
    } catch {
      // JSON이 깨졌으면 마크다운으로 읽는다
    }
  }
  return trimmed
    .split("\n")
    .filter((line) => !/^\s*#{1,6}\s/.test(line))
    .map((line) => squashSpaces(retroPlainText(line)))
    .filter(Boolean);
}

const FIRST_LINE_MIN = 8;

/** 첫 문장: 그해 첫 글(모임 달이 가장 이른 글)의 첫 줄(공통 질문 줄은 건너뜀). 첫 글에 줄이 없으면 다음 글 */
export function firstSentence(
  posts: YearReviewSourcePost[],
  questionOf: QuestionOf = noQuestion,
): YearReviewPerson["first"] {
  for (const p of [...posts].sort(byMonth)) {
    const line = bodyLines(p.content).find(
      (l) =>
        // "근황"·"집 찾기" 같은 머리말 줄은 문장이 아니다
        len(l) >= FIRST_LINE_MIN &&
        /[가-힣A-Za-z].*[가-힣A-Za-z]/.test(l) &&
        !isQuestionLine(l, questionOf(monthOf(p))),
    );
    if (!line) continue;
    let text = line;
    if (len(text) > QUOTE_MAX) text = sentences(text)[0] ?? text;
    if (len(text) > QUOTE_MAX)
      text = `${[...text].slice(0, QUOTE_MAX - 1).join("")}…`;
    return { month: monthOf(p), retroId: p.id, title: p.title, text };
  }
  return null;
}

// --- 주제·겹친 사람·숫자 ----------------------------------------------------------------

/** 많이 쓴 주제는 쓴 달이 많은 순으로 5개까지 (대표 문장도 이만큼만 뽑는다). 겹친 사람은 주제 전부로 본다 */
export const THEMES_MAX = 5;
export const THEME_NAME_MAX = 14;
/** 두드러진 숫자: 제일 먼저 올린 횟수는 모임 수의 3분의 1 이상, 댓글은 이 개수 이상 */
export const STANDOUT_FIRSTS_RATIO = 1 / 3;
export const STANDOUT_COMMENTS = 10;

/**
 * 주제 이름 묶기 검사: 글마다 따로 붙인 주제 이름("독서"·"꾸준히 책 읽기")을 AI가 한 이름으로 묶은 결과.
 * 빠진 이름·모르는 이름·너무 긴 이름은 problems에 남기고, 그 이름은 제 이름을 쓴다.
 */
export function reviewThemeMerge(
  names: string[],
  raw: { name: string; theme: string }[],
): { problems: string[]; rename: (name: string) => string } {
  const problems: string[] = [];
  const map = new Map<string, string>();
  for (const r of raw) {
    const theme = r.theme.trim();
    if (!names.includes(r.name))
      problems.push(`주어지지 않은 이름 "${r.name}"`);
    else if (!theme || len(theme) > THEME_NAME_MAX)
      problems.push(
        `"${r.name}"의 묶은 이름은 ${THEME_NAME_MAX}자 안쪽이어야 해요`,
      );
    else map.set(r.name, theme);
  }
  for (const n of names)
    if (!raw.some((r) => r.name === n)) problems.push(`"${n}"이 빠졌어요`);
  return { problems, rename: (name) => map.get(name) ?? name };
}

/** 많이 쓴 주제: 글마다 뽑은 주제(extract.ts의 topics)를 모아 주제마다 쓴 달. 달이 많은 주제부터 */
export function personThemes(
  entries: { month: number; themes: string[] }[],
  rename: (name: string) => string = (name) => name,
): { title: string; months: number[] }[] {
  const by = new Map<string, Set<number>>();
  for (const e of entries)
    for (const t of e.themes.map(rename))
      by.set(t, (by.get(t) ?? new Set()).add(e.month));
  return [...by]
    .map(([title, ms]) => ({ title, months: [...ms].sort((a, b) => a - b) }))
    .sort(
      (a, b) =>
        b.months.length - a.months.length ||
        a.months[0]! - b.months[0]! ||
        a.title.localeCompare(b.title, "ko"),
    );
}

/** 나와 겹친 사람: 내 주제마다 같은 주제를 쓴 다른 멤버 전부. 겹친 사람이 많은 주제부터 */
export function overlapFor(
  memberId: string,
  all: { memberId: string; who: string; themes: string[] }[],
): YearReviewPerson["overlap"] {
  const me = all.find((x) => x.memberId === memberId);
  if (!me) return [];
  return me.themes
    .map((theme) => ({
      theme,
      people: all
        .filter((x) => x.memberId !== memberId && x.themes.includes(theme))
        .map((x) => ({ memberId: x.memberId, who: x.who })),
    }))
    .filter((t) => t.people.length)
    .sort((a, b) => b.people.length - a.people.length);
}

/** 두드러진 숫자: 기준을 넘을 때만 값 */
export function standoutNumbers(
  member: { firsts: number; comments: number },
  meetings: number,
  commentsSince: string | null,
): YearReviewPerson["standout"] {
  const firstsOk =
    member.firsts > 0 &&
    member.firsts >= Math.ceil(meetings * STANDOUT_FIRSTS_RATIO);
  return {
    firsts: firstsOk ? { count: member.firsts, meetings } : null,
    comments:
      member.comments >= STANDOUT_COMMENTS
        ? { count: member.comments, since: commentsSince }
        : null,
  };
}

// --- 나의 한 줄들 ------------------------------------------------------------------------

/** 한 줄 상한 (공백 포함). AI에는 24자 안팎을 부탁하고 이 길이를 넘으면 다시 뽑는다 */
export const LINE_TARGET = 24;
export const LINE_MAX = 28;
/** 이 글자 수(공백 포함, 공백은 하나로) 이하인 글은 요약하지 않고 원문을 쓴다 */
export const SHORT_POST_MAX = 120;

/** 달마다 한 편: 같은 달에 두 편이면 먼저 올린 글 */
export function linePosts(
  posts: YearReviewSourcePost[],
): YearReviewSourcePost[] {
  const first = new Map<number, YearReviewSourcePost>();
  for (const p of [...posts].sort(byCreated))
    if (!first.has(monthOf(p))) first.set(monthOf(p), p);
  return [...first.entries()].sort(([a], [b]) => a - b).map(([, p]) => p);
}

/** 한 줄을 어떻게 만들지: 짧은 글은 원문, 긴 글은 요약, 본문이 비면 제목 */
export function lineMode(text: string): "summary" | "original" | "title" {
  const t = squashSpaces(text);
  if (!t) return "title";
  return len(t) <= SHORT_POST_MAX ? "original" : "summary";
}

/** 한 줄이 필요한 달: 요약할 달, 원문을 쓰지만 한 줄에 다 들지 않는 달 */
function lineNeeds(posts: YearReviewSourcePost[], questionOf: QuestionOf) {
  return linePosts(posts).map((p) => {
    const text = squashSpaces(ownText(p.content, questionOf(monthOf(p))));
    const mode = lineMode(text);
    return {
      post: p,
      month: monthOf(p),
      text,
      mode,
      needsAi:
        mode === "summary" || (mode === "original" && len(text) > LINE_MAX),
    };
  });
}

/** 나의 한 줄들. AI 한 줄이 없으면 원문 첫 문장을 줄여 쓴다(검토 문서에 경고) */
export function personLines(
  posts: YearReviewSourcePost[],
  extract: PersonExtract | null,
  questionOf: QuestionOf = noQuestion,
): YearReviewPerson["lines"] {
  return lineNeeds(posts, questionOf).map((n) => {
    const base = { month: n.month, retroId: n.post.id };
    if (n.mode === "title")
      return { ...base, text: n.post.title, source: "title" as const };
    if (!n.needsAi)
      return { ...base, text: n.text, source: "original" as const };
    const ai = extract?.lines.find((l) => l.month === n.month)?.line;
    if (ai) return { ...base, text: ai, source: n.mode };
    const first = sentences(n.text)[0] ?? n.text;
    const cut =
      len(first) > LINE_MAX
        ? `${[...first].slice(0, LINE_MAX - 1).join("")}…`
        : first;
    return { ...base, text: cut, source: "original" as const };
  });
}

// --- AI 결과 검사 -------------------------------------------------------------------------

export const STORY_TITLE_MAX = 12;
export const STORY_STEP_MAX = 20;
export const STORIES_MAX = 2;

/** 사람마다 글 전체를 읽혀 AI로 뽑는 것 (scripts/year-review/person.ts) */
export interface PersonExtract {
  lines: { month: number; line: string }[];
  stories: {
    title: string;
    steps: { month: number; text: string }[];
    from: { month: number; sentence: string };
    to: { month: number; sentence: string };
  }[];
  themes: { theme: string; month: number; sentence: string }[];
}

/** 그 달 글 중 문장이 원문에 그대로 있는 글 */
function postWith(
  posts: YearReviewSourcePost[],
  month: number,
  sentence: string,
): YearReviewSourcePost | undefined {
  return posts.find(
    (p) => monthOf(p) === month && excerptInSource(sentence, p.content),
  );
}

/**
 * AI 결과를 규칙으로 검사한다. 어긋난 항목은 problems에 이유를 남기고 kept에서 뺀다.
 * problems가 있으면 스크립트가 이유를 붙여 다시 뽑는다.
 */
export function reviewPersonExtract(
  raw: PersonExtract,
  ctx: {
    posts: YearReviewSourcePost[];
    themes: { title: string; months: number[] }[];
    questionOf?: QuestionOf;
  },
): { problems: string[]; kept: PersonExtract } {
  const problems: string[] = [];
  const months = new Set(ctx.posts.map(monthOf));

  const lines: PersonExtract["lines"] = [];
  for (const n of lineNeeds(ctx.posts, ctx.questionOf ?? noQuestion)) {
    if (!n.needsAi) continue;
    const l = raw.lines.find((x) => x.month === n.month);
    if (!l?.line.trim()) problems.push(`${n.month}월 한 줄이 없어요`);
    else if (len(l.line) > LINE_MAX)
      problems.push(`${n.month}월 한 줄 "${l.line}"이 ${LINE_MAX}자를 넘어요`);
    else if (
      n.mode === "original" &&
      !excerptInSource(l.line, n.post.content) &&
      !excerptInSource(l.line, n.post.title)
    )
      problems.push(
        `${n.month}월은 짧은 글이라 원문 그대로여야 하는데 "${l.line}"이 본문·제목에 없어요`,
      );
    else lines.push(l);
  }

  const stories: PersonExtract["stories"] = [];
  for (const s of raw.stories) {
    const ms = s.steps.map((x) => x.month);
    const last = s.steps.at(-1);
    const problem = !s.title.trim()
      ? "이름이 없어요"
      : len(s.title) > STORY_TITLE_MAX
        ? `이름이 ${STORY_TITLE_MAX}자를 넘어요`
        : s.steps.length < 2 || ms.some((m, i) => i > 0 && m <= ms[i - 1]!)
          ? "서로 다른 두 달 이상이 달 순서로 있어야 해요"
          : ms.some((m) => !months.has(m))
            ? `글을 쓰지 않은 달이 있어요 (${ms.filter((m) => !months.has(m)).join(", ")}월)`
            : s.steps.some(
                  (x) => !x.text.trim() || len(x.text) > STORY_STEP_MAX,
                )
              ? `단계 한 줄은 ${STORY_STEP_MAX}자 안쪽이어야 해요`
              : s.from.month !== ms[0] || s.to.month !== last!.month
                ? "처음·끝 문장은 첫 단계·끝 단계 달의 글에서 골라야 해요"
                : [s.from, s.to].some((x) => len(x.sentence) > QUOTE_MAX)
                  ? `처음·끝 문장은 ${QUOTE_MAX}자 안쪽이어야 해요`
                  : [s.from, s.to].find(
                        (x) => !postWith(ctx.posts, x.month, x.sentence),
                      )
                    ? "처음·끝 문장이 그 달 글에 그대로 없어요"
                    : null;
    if (problem) problems.push(`이어진 이야기 "${s.title}": ${problem}`);
    else stories.push(s);
  }
  if (stories.length > STORIES_MAX) {
    problems.push(`이어진 이야기는 ${STORIES_MAX}개까지예요`);
    stories.length = STORIES_MAX;
  }

  const themes: PersonExtract["themes"] = [];
  for (const t of raw.themes)
    if (!ctx.themes.some((x) => x.title === t.theme))
      problems.push(`주어지지 않은 주제 "${t.theme}"`);
  for (const theme of ctx.themes) {
    const t = raw.themes.find((x) => x.theme === theme.title);
    const problem = !t
      ? "대표 문장이 없어요"
      : !theme.months.includes(t.month)
        ? `${t.month}월은 이 주제를 쓴 달이 아니에요`
        : len(t.sentence) > QUOTE_MAX
          ? `대표 문장이 ${QUOTE_MAX}자를 넘어요`
          : !postWith(ctx.posts, t.month, t.sentence)
            ? `대표 문장 "${t.sentence}"이 ${t.month}월 글에 그대로 없어요`
            : null;
    if (problem) problems.push(`주제 "${theme.title}": ${problem}`);
    else themes.push(t!);
  }
  return { problems, kept: { lines, stories, themes } };
}

// --- 조립 --------------------------------------------------------------------------------

/** 검사를 통과한 이야기에 글 id를 붙인다 */
export function personStories(
  posts: YearReviewSourcePost[],
  extract: PersonExtract | null,
): YearReviewPerson["stories"] {
  const at = (x: { month: number; sentence: string }): YearReviewSentence => ({
    month: x.month,
    retroId: postWith(posts, x.month, x.sentence)?.id ?? "",
    text: x.sentence,
  });
  return (extract?.stories ?? []).map((s) => ({
    title: s.title,
    steps: s.steps,
    from: at(s.from),
    to: at(s.to),
  }));
}

/** 주제에 대표 문장을 붙인다. 없으면 quote는 null */
export function personThemeQuotes(
  posts: YearReviewSourcePost[],
  themes: { title: string; months: number[] }[],
  extract: PersonExtract | null,
): YearReviewPerson["themes"] {
  return themes.map((t) => {
    const q = extract?.themes.find((x) => x.theme === t.title);
    const p = q && postWith(posts, q.month, q.sentence);
    return {
      ...t,
      quote:
        q && p ? { month: q.month, retroId: p.id, text: q.sentence } : null,
    };
  });
}

// --- 캐시 --------------------------------------------------------------------------------

/** 같은 키(입력·프롬프트·모델)면 AI를 다시 부르지 않고 저장한 결과를 돌려준다 */
export async function cachedExtract<T>(io: {
  file: string;
  key: string;
  read: (file: string) => Promise<string | null>;
  write: (file: string, text: string) => Promise<void>;
  call: () => Promise<T>;
}): Promise<{ result: T; cached: boolean }> {
  const raw = await io.read(io.file);
  const saved: unknown = raw ? JSON.parse(raw) : null;
  if (isRecord(saved) && saved.key === io.key && "result" in saved)
    // 같은 키로 이 함수가 쓴 파일이라 모양이 T다
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return { result: saved.result as T, cached: true };
  const result = await io.call();
  await io.write(io.file, JSON.stringify({ key: io.key, result }, null, 2));
  return { result, cached: false };
}
