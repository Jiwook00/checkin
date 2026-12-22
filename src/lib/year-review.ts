import type { CoverPiece } from "./checkout-cover.ts";
// 연말 결산 "체크아웃" 데이터 (#309, 에픽 #307)
//
// 화면은 운영 DB checkin_year_reviews.data(YearReviewData)를 읽는다. 저장소가 공개라 글 발췌·사진 주소는 코드에 두지 않는다.
// 숫자는 이 파일의 computeYearStats가 계산하고, 코너 내용은 scripts/year-review/가 AI로 뽑은 뒤 사람이 고쳐 올린다.
// Deno 스크립트도 이 파일을 import하므로 다른 모듈을 import하지 않는다.

// --- DB에 들어가는 모양 --------------------------------------------------------

/** 항목을 누르면 옆 패널에 나오는 원래 글의 한 부분 */
export interface YearReviewEntry {
  retroId: string;
  who: string;
  month: number;
  title: string;
  excerpt: string;
  // 그 부분의 사진. 없으면 빈 배열
  images: string[];
}

export interface YearReviewStats {
  meetings: number;
  posts: number;
  members: number;
  // 공백을 뺀 글자 수
  chars: number;
  comments: number;
  reactions: number;
  // 댓글·반응이 처음 생긴 달 ("2026-08"). 없으면 null
  engagementSince: string | null;
  firstPoster: { who: string[]; count: number };
}

export interface YearReviewMonth {
  month: number;
  posts: number;
}

export interface YearReviewMemberStats {
  who: string;
  posts: number;
  months: number;
  chars: number;
  comments: number;
  firsts: number;
}

export interface YearReviewTimelineRow {
  who: string;
  // months와 같은 순서. 그 달에 글이 없으면 null, 여러 편이면 먼저 올린 글
  // heading: 제목이 "N월 회고"뿐일 때 대신 보여 줄 글의 첫 소제목
  cells: ({ retroId: string; title: string; heading?: string } | null)[];
}

export interface YearReviewShelf {
  key: "game" | "homecook" | "restaurant" | "music" | "made" | "bought";
  title: string;
  by: string;
  // sub: 이름 옆에 작게 붙는 부제(곡이면 가수). 없어도 된다
  // entry: 글에서 뽑은 칸이 아니면 retroId는 ""이고 month는 0(달 모름)이다
  items: { name: string; sub?: string; meta: string; entry: YearReviewEntry }[];
}

export interface YearReviewQuestion {
  month: number;
  question: string;
  answers: {
    who: string;
    answer: string;
    note: string;
    entry: YearReviewEntry;
  }[];
}

export interface YearReviewTheme {
  title: string;
  when: string;
  quote: string;
  people: { who: string; entries: YearReviewEntry[] }[];
}

export interface YearReviewAward {
  id: string;
  name: string;
  rule: string;
  winners: string[];
  stat: string;
}

export interface YearReviewPlan {
  who: string;
  jan: { text: string; entry: YearReviewEntry };
  steps: { month: number; text: string; entry: YearReviewEntry }[];
}

export interface YearReviewData {
  year: number;
  // 화면에 그리는 멤버 순서 (닉네임)
  people: string[];
  stats: YearReviewStats;
  months: YearReviewMonth[];
  timeline: YearReviewTimelineRow[];
  shelves: YearReviewShelf[];
  questions: YearReviewQuestion[];
  themes: YearReviewTheme[];
  awards: YearReviewAward[];
  plans: YearReviewPlan[];
}

// --- 계산 입력 ------------------------------------------------------------------

export interface YearReviewSourcePost {
  id: string;
  memberId: string;
  nickname: string;
  title: string;
  // 모임 달 "YYYY-MM"
  session: string;
  createdAt: string;
  // content_markdown 그대로 (마크다운 또는 tiptap JSON)
  content: string;
}

export interface YearReviewSourceComment {
  id: string;
  retrospectiveId: string;
  memberId: string;
  createdAt: string;
}

export interface YearReviewSourceReaction {
  targetType: "retrospective" | "comment";
  targetId: string;
  createdAt?: string;
}

// --- 본문 ------------------------------------------------------------------------

/** "<임시 공지글> …"처럼 꺾쇠 머리말에 "공지"가 있는 글. 회고가 아니라 통계에서 뺀다 */
export function isNoticePost(title: string): boolean {
  return /^\s*[<[(][^>\])]*공지[^>\])]*[>\])]/.test(title);
}

/**
 * 통계·뽑기·체크아웃 얼굴 격자에서 뺄 글. 운영 DB 글은 지우지 않는다.
 * 결산 스크립트(scripts/year-review/build.ts)와 앱(checkoutGroup)이 같은 목록을 본다 (#411)
 */
export const EXCLUDED_POSTS: { id: string; reason: string }[] = [
  // 같은 글을 두 번 올림: 먼저 올린 글을 빼고 고쳐 올린 글을 남긴다 (owner 결정)
  { id: "044743c6-dba0-47a8-8541-b212f427cb26", reason: "같은 글 중복 올림" },
];

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const BLOCKS = new Set([
  "paragraph",
  "heading",
  "listItem",
  "blockquote",
  "codeBlock",
]);

function tiptapText(node: unknown, keepImages: boolean): string {
  if (!isRecord(node)) return "";
  if (node.type === "text")
    return typeof node.text === "string" ? node.text : "";
  if (node.type === "hardBreak") return "\n";
  if (node.type === "image") {
    const src = isRecord(node.attrs) ? node.attrs.src : undefined;
    return keepImages && typeof src === "string" ? `\n![](${src})\n` : "";
  }
  const children = Array.isArray(node.content) ? node.content : [];
  const inner = children.map((c) => tiptapText(c, keepImages)).join("");
  return BLOCKS.has(String(node.type)) ? `${inner}\n` : inner;
}

/**
 * 글 본문을 읽는 글자로 바꾼다. tiptap JSON은 글자만 꺼내고, 마크다운은 기호와 주소를 지운다.
 * keepImages면 사진을 `![](주소)` 줄로 남긴다 (AI 뽑기가 그 부분의 사진을 고를 수 있게).
 */
export function retroPlainText(
  content: string,
  opts: { keepImages?: boolean } = {},
): string {
  const keepImages = opts.keepImages ?? false;
  const trimmed = content.trim();
  if (trimmed.startsWith('{"type":"doc"')) {
    try {
      const doc: unknown = JSON.parse(trimmed);
      return tiptapText(doc, keepImages).trim();
    } catch {
      // JSON이 깨졌으면 마크다운으로 읽는다
    }
  }
  if (keepImages) return trimmed;
  return stripMarkdown(trimmed);
}

function stripMarkdown(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "")
    .replace(/^\s*(?:-{3,}|\*{3,})\s*$/gm, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!>|~])/g, "$1")
    .replace(/[#*_>`~|]/g, "");
}

/** 제목이 "11월 회고"처럼 달만 알려 주는 글 */
export function isGenericMonthTitle(title: string): boolean {
  return /^\s*(?:\d{4}\s*년\s*)?(?:\d{1,2}\s*월\s*)?(?:모임\s*)?회고\s*$/.test(
    title,
  );
}

function tiptapHeading(node: unknown): string | null {
  if (!isRecord(node)) return null;
  if (node.type === "heading") {
    const text = tiptapText(node, false).trim();
    return text && !isGenericMonthTitle(text) ? text : null;
  }
  for (const child of Array.isArray(node.content) ? node.content : []) {
    const found = tiptapHeading(child);
    if (found) return found;
  }
  return null;
}

/** 글의 첫 소제목. "N월 회고"뿐인 소제목은 건너뛴다. 없으면 null */
export function firstHeading(content: string): string | null {
  const trimmed = content.trim();
  if (trimmed.startsWith('{"type":"doc"')) {
    try {
      return tiptapHeading(JSON.parse(trimmed));
    } catch {
      // JSON이 깨졌으면 마크다운으로 읽는다
    }
  }
  for (const line of trimmed.split("\n")) {
    const raw = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line)?.[1];
    // 굵게·기울임·코드 기호는 글자가 아니다
    const text = raw?.replace(/[*_`]/g, "").trim();
    if (text && !isGenericMonthTitle(text)) return text;
  }
  return null;
}

const squash = (text: string) => stripMarkdown(text).replace(/\s/g, "");

/** 발췌가 원문의 한 부분을 그대로 옮긴 것인가. 서식 기호와 공백만 무시한다 */
export function excerptInSource(excerpt: string, content: string): boolean {
  const needle = squash(excerpt);
  return needle.length > 0 && squash(retroPlainText(content)).includes(needle);
}

/** 노션이 내보낸 서명 주소. 몇 시간 뒤 만료돼서 화면에 쓸 수 없다 */
function isExpiringImageUrl(url: string): boolean {
  try {
    const { hostname, searchParams } = new URL(url);
    return (
      hostname === "notion.so" ||
      hostname.endsWith(".notion.so") ||
      hostname.includes("notion-static") ||
      searchParams.has("X-Amz-Signature")
    );
  } catch {
    return true;
  }
}

export const MAX_ENTRY_IMAGES = 4;

/** 항목에 담을 사진: 원문에 있는 http(s) 주소만, 만료되는 주소는 빼고, 4장까지 */
export function pickImages(urls: string[], content: string): string[] {
  return [...new Set(urls)]
    .filter(
      (u) =>
        /^https?:\/\//.test(u) && content.includes(u) && !isExpiringImageUrl(u),
    )
    .slice(0, MAX_ENTRY_IMAGES);
}

/** 공백을 뺀 글자 수 (한글 한 글자 = 1) */
export function countChars(text: string): number {
  return [...text.replace(/\s/g, "")].length;
}

// --- 숫자 --------------------------------------------------------------------------

const monthOf = (session: string) => Number(session.slice(5, 7));

export function computeYearStats(input: {
  year: number;
  posts: YearReviewSourcePost[];
  comments: YearReviewSourceComment[];
  reactions: YearReviewSourceReaction[];
  // 통계에서 뺄 글 id (같은 글을 두 번 올린 경우 등)
  excludeIds?: string[];
}): {
  stats: YearReviewStats;
  months: YearReviewMonth[];
  members: YearReviewMemberStats[];
  timeline: YearReviewTimelineRow[];
} {
  const prefix = `${input.year}-`;
  const posts = input.posts
    .filter(
      (p) =>
        p.session.startsWith(prefix) &&
        !isNoticePost(p.title) &&
        !input.excludeIds?.includes(p.id),
    )
    .sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
  const postIds = new Set(posts.map((p) => p.id));
  const comments = input.comments.filter((c) => postIds.has(c.retrospectiveId));
  const commentIds = new Set(comments.map((c) => c.id));
  const reactions = input.reactions.filter((r) =>
    r.targetType === "retrospective"
      ? postIds.has(r.targetId)
      : commentIds.has(r.targetId),
  );

  const sessions = [...new Set(posts.map((p) => p.session))].sort();
  const lastMonth = monthOf(sessions.at(-1) ?? "0000-00");
  const firstMonth = monthOf(sessions[0] ?? "0000-01");
  const monthNums = Array.from(
    { length: Math.max(0, lastMonth - firstMonth + 1) },
    (_, i) => firstMonth + i,
  );

  // 사람 순서: 처음 글을 올린 순
  const byMember = new Map<
    string,
    YearReviewMemberStats & { sessions: Set<string> }
  >();
  for (const p of posts) {
    const m = byMember.get(p.memberId) ?? {
      who: p.nickname,
      posts: 0,
      months: 0,
      chars: 0,
      comments: 0,
      firsts: 0,
      sessions: new Set<string>(),
    };
    m.posts += 1;
    m.chars += countChars(retroPlainText(p.content));
    m.sessions.add(p.session);
    m.months = m.sessions.size;
    byMember.set(p.memberId, m);
  }
  for (const c of comments) {
    const m = byMember.get(c.memberId);
    if (m) m.comments += 1;
  }
  for (const s of sessions) {
    const first = posts.find((p) => p.session === s);
    const m = first && byMember.get(first.memberId);
    if (m) m.firsts += 1;
  }

  const members = [...byMember.values()].map((m) => ({
    who: m.who,
    posts: m.posts,
    months: m.months,
    chars: m.chars,
    comments: m.comments,
    firsts: m.firsts,
  }));
  const topFirst = Math.max(0, ...members.map((m) => m.firsts));
  const engagementDates = [
    ...comments.map((c) => c.createdAt),
    ...reactions.map((r) => r.createdAt ?? ""),
  ].filter(Boolean);

  return {
    stats: {
      meetings: sessions.length,
      posts: posts.length,
      members: members.length,
      chars: members.reduce((n, m) => n + m.chars, 0),
      comments: comments.length,
      reactions: reactions.length,
      engagementSince: engagementDates.length
        ? engagementDates.sort()[0]!.slice(0, 7)
        : null,
      firstPoster: {
        who: members
          .filter((m) => m.firsts === topFirst && topFirst > 0)
          .map((m) => m.who),
        count: topFirst,
      },
    },
    months: monthNums.map((month) => ({
      month,
      posts: posts.filter((p) => monthOf(p.session) === month).length,
    })),
    members,
    timeline: [...byMember.entries()].map(([memberId, m]) => ({
      who: m.who,
      cells: monthNums.map((month) => {
        const p = posts.find(
          (x) => x.memberId === memberId && monthOf(x.session) === month,
        );
        if (!p) return null;
        const heading = isGenericMonthTitle(p.title)
          ? firstHeading(p.content)
          : null;
        return heading
          ? { retroId: p.id, title: p.title, heading }
          : { retroId: p.id, title: p.title };
      }),
    })),
  };
}

/** 숫자로 정해지는 어워드. 동점이면 모두 받는다. 서랍에서 세는 어워드는 스크립트가 덧붙인다 */
export function statAwards(
  members: YearReviewMemberStats[],
  meetings: number,
): YearReviewAward[] {
  const top = (pick: (m: YearReviewMemberStats) => number, pool = members) => {
    const best = Math.max(0, ...pool.map(pick));
    return {
      best,
      winners: pool
        .filter((m) => pick(m) === best && best > 0)
        .map((m) => m.who),
    };
  };
  const months = top((m) => m.months);
  const firsts = top((m) => m.firsts);
  const chars = top((m) => m.chars);
  const comments = top((m) => m.comments);
  // 짧고 굵게: 3편 이상 쓴 사람 중 평균 글자가 가장 적은 사람
  const pool = members.filter((m) => m.posts >= 3);
  const avg = (m: YearReviewMemberStats) => Math.round(m.chars / m.posts);
  const shortAvg = Math.min(...pool.map(avg));
  const shortWinners = pool.filter((m) => avg(m) === shortAvg);
  const shortest = shortWinners[0];
  const fmt = (n: number) => n.toLocaleString("ko-KR");
  return [
    {
      id: "calendar",
      name: "빈칸 없는 달력",
      rule: "가장 많은 달에 회고를 쓴 사람",
      winners: months.winners,
      stat: `${meetings}번 중 ${months.best}번`,
    },
    {
      id: "first",
      name: "첫 장을 연 사람",
      rule: "가장 자주 제일 먼저 올린 사람",
      winners: firsts.winners,
      stat: `${meetings}번 중 ${firsts.best}번 1등`,
    },
    {
      id: "saga",
      name: "대하소설",
      rule: "한 해 동안 가장 많이 쓴 사람",
      winners: chars.winners,
      stat: `${fmt(chars.best)}자`,
    },
    {
      id: "talk",
      name: "먼저 말을 건 사람",
      rule: "댓글을 가장 많이 남긴 사람",
      winners: comments.winners,
      stat: `댓글 ${comments.best}개`,
    },
    {
      id: "short",
      name: "한 줄의 미학",
      rule: "가장 짧고 굵게 쓴 사람 (3편 이상)",
      winners: shortWinners.map((m) => m.who),
      stat: shortest ? `${shortest.posts}편 평균 ${fmt(shortAvg)}자` : "",
    },
  ];
}

/**
 * 이미 확인한 결산의 timeline에 열한 달 소제목(heading)만 더한다 (#316).
 * 제목이 "N월 회고"뿐인 칸만 채우고, 이미 heading이 있는 칸과 다른 키(AI로 뽑은 내용)는 그대로 둔다.
 * contents에 글이 없는 칸은 missing에 글 id를 담는다.
 */
export function fillTimelineHeadings<
  T extends { timeline: YearReviewTimelineRow[] },
>(
  data: T,
  contents: ReadonlyMap<string, string>,
): { data: T; filled: number; missing: string[] } {
  let filled = 0;
  const missing: string[] = [];
  const timeline = data.timeline.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => {
      if (!cell || cell.heading || !isGenericMonthTitle(cell.title))
        return cell;
      const content = contents.get(cell.retroId);
      if (content === undefined) {
        missing.push(cell.retroId);
        return cell;
      }
      const heading = firstHeading(content);
      if (!heading) return cell;
      filled += 1;
      return { ...cell, heading };
    }),
  }));
  return { data: { ...data, timeline }, filled, missing };
}

// --- 사람별 체크아웃 (#328) ---------------------------------------------------------
//
// 운영 DB checkin_year_review_people(year, member_id, data)의 data. 한 사람 한 줄이고, 화면은 로그인한 멤버(또는 고른 멤버)의 줄을 읽는다.
// 장마다 값이 없으면 null이나 빈 배열이고, 그 장은 건너뛴다. 만드는 규칙은 year-review-person.ts, 뽑기는 scripts/year-review/person.ts.

/** 그 사람 글의 한 문장. text는 원문 그대로이거나(첫 문장·대표 문장) 한 줄로 줄인 말(한 줄들) */
export interface YearReviewSentence {
  month: number;
  retroId: string;
  text: string;
}

export interface YearReviewPerson {
  year: number;
  memberId: string;
  who: string;
  /** Owner가 고른 표지 사진. 순서가 자리 순서이고 src는 checkin-images 객체 경로 (upload.ts --cover) */
  cover?: CoverPiece[];
  /** Owner가 검토한 1년 요약 한 줄. 없으면 표지는 주제 문장으로 대신한다 (V106) */
  coverLine?: string;
  /** 첫 문장: 그해 첫 글의 첫 줄. 줄이 하나도 없으면 null */
  first: (YearReviewSentence & { title: string }) | null;
  /** 숫자 장: 글 수·공백 뺀 글자 수·글을 쓴 달·그해 모임 수 */
  numbers: { posts: number; chars: number; months: number[]; meetings: number };
  /** 두드러진 숫자. 기준(STANDOUT_*)을 넘을 때만 값이 있다 */
  standout: {
    firsts: { count: number; meetings: number } | null;
    // since: 댓글이 처음 생긴 달 ("2026-08")
    comments: { count: number; since: string | null } | null;
  };
  /** 자주 쓴 말: 상위 3개와 실제 횟수, 그 말이 든 내 문장(mark는 밑줄 칠 글자). 2번 넘게 쓴 말이 없으면 null */
  words: {
    list: { word: string; count: number }[];
    sentences: (YearReviewSentence & { word: string; mark: string })[];
  } | null;
  /** 많이 쓴 주제: 쓴 달이 많은 순. quote는 그 주제의 대표 문장(원문) */
  themes: {
    title: string;
    months: number[];
    quote: YearReviewSentence | null;
  }[];
  /** 나의 한 줄들: 글을 쓴 달마다 하나(같은 달 두 편이면 먼저 올린 글). 글이 없는 달은 없다 */
  lines: (YearReviewSentence & {
    // summary: 줄인 말 · original: 짧은 글이라 원문 그대로 · title: 본문이 비어 제목
    source: "summary" | "original" | "title";
  })[];
  /** 이어진 이야기 0~2개. 단계는 달 순서, from·to는 첫 달·끝 달 글의 원문 한 문장(두 장 잇기) */
  stories: {
    title: string;
    steps: { month: number; text: string }[];
    from: YearReviewSentence;
    to: YearReviewSentence;
  }[];
  /** 나와 겹친 사람: 주제마다 같은 주제를 쓴 다른 멤버 전부 (줄이기는 화면에서) */
  overlap: { theme: string; people: { memberId: string; who: string }[] }[];
  /** 나의 기록: 이름과 이유 한 줄. 둘을 받은 사람은 두 개 */
  record: { name: string; reason: string }[] | null;
}
