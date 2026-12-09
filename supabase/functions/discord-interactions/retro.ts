// /회고시작 순수 로직 (이슈 #217). DB·디스코드를 부르지 않아서 테스트가 바로 돈다
//
// 오늘 모임 고르기 → 회고 회차 → 발표 순서 → 채팅 메시지. 규칙은 docs/acceptance.md E22~E24.
// 회고 회차(checkin_retrospectives.session)는 모임이 열리는 달(checkin_vote_polls.session)보다 한 달 앞선다 (src/lib/record.ts getMeetingMonth 의 반대)

export interface RetroPoll {
  id: string;
  type: string;
  status: string;
  session: string;
  confirmed_date: string | null;
}

export interface RetroArticle {
  id: string;
  title: string;
  member_id: string;
  nickname: string | null;
  presentation_order: number | null;
  created_at: string;
}

export type PickedMeeting =
  | {
      kind: "ok";
      poll: RetroPoll;
      meetingSession: string;
      retroSession: string;
      meetingDate: string;
    }
  | { kind: "none" | "offline" | "duplicate" | "bad_session" };

const SESSION_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

const seoulDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 서울 기준 오늘 (YYYY-MM-DD) */
export function seoulToday(now: Date): string {
  return seoulDate.format(now);
}

/** "2027-01" → "2026-12". 형식이 틀리면 null */
export function previousSession(session: string): string | null {
  const match = SESSION_PATTERN.exec(session);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return `${String(prevYear).padStart(4, "0")}-${String(prevMonth).padStart(
    2,
    "0",
  )}`;
}

/** 오늘 확정된 온라인 모임이 정확히 한 건일 때만 그 모임으로 회고 회차를 고른다 */
export function pickMeeting(
  polls: readonly RetroPoll[],
  today: string,
): PickedMeeting {
  const todays = polls.filter(
    (p) => p.status === "confirmed" && p.confirmed_date === today,
  );
  if (todays.length === 0) return { kind: "none" };
  if (todays.length > 1) return { kind: "duplicate" };
  const poll = todays[0];
  if (poll.type !== "online") return { kind: "offline" };
  const retroSession = previousSession(poll.session);
  if (!retroSession) return { kind: "bad_session" };
  return {
    kind: "ok",
    poll,
    meetingSession: poll.session,
    retroSession,
    meetingDate: today,
  };
}

/** 번호 큰 순 → 같은 번호·NULL 은 먼저 등록한 순 → 글 ID 순. NULL 은 번호 있는 글 뒤 */
export function orderArticles<T extends RetroArticle>(
  articles: readonly T[],
): T[] {
  return [...articles].sort((a, b) => {
    const ao = a.presentation_order;
    const bo = b.presentation_order;
    if (ao !== null && bo !== null && ao !== bo) return bo - ao;
    if ((ao === null) !== (bo === null)) return ao === null ? 1 : -1;
    const byCreated = Date.parse(a.created_at) - Date.parse(b.created_at);
    if (byCreated !== 0) return byCreated;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

// 디스코드 메시지 상한은 2000자다
const MESSAGE_MAX = 2000;
// "…외 N명" 줄을 위해 남겨 두는 자리
const OVERFLOW_RESERVE = 80;
const ENTRY_MAX = 400;
const TITLE_MAX = 60;
const NICKNAME_MAX = 30;
const QUESTION_MAX = 300;

// 마스킹 링크·굵게·멘션·채널·제목(#)·인용 서식을 깨는 문자를 이스케이프한다
function escapeMarkdown(text: string): string {
  return text.replace(/([\\*_~`|>[\]()<#@])/g, "\\$1");
}

function clean(text: string, max: number): string {
  const folded = text.replace(/\s+/g, " ").trim();
  const chars = Array.from(folded);
  return escapeMarkdown(
    chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : folded,
  );
}

export interface RetroMessageInput {
  meetingSession: string;
  meetingDate: string;
  retroSession: string;
  articles: readonly RetroArticle[];
  /** 승인된 공통 질문. 없으면 null */
  question: string | null;
  siteUrl: string;
}

export interface RetroMessage {
  content: string;
  allowedMentions: { parse: never[] };
}

function sessionLabel(session: string): string {
  const match = SESSION_PATTERN.exec(session);
  return match ? `${match[1]}년 ${Number(match[2])}월` : clean(session, 20);
}

interface MemberEntry {
  nickname: string;
  articles: RetroArticle[];
}

function groupByMember(articles: readonly RetroArticle[]): MemberEntry[] {
  const groups = new Map<string, MemberEntry>();
  for (const article of orderArticles(articles)) {
    const group = groups.get(article.member_id);
    if (group) group.articles.push(article);
    else {
      groups.set(article.member_id, {
        nickname: article.nickname?.trim() || "멤버",
        articles: [article],
      });
    }
  }
  return [...groups.values()];
}

function entryLine(n: number, entry: MemberEntry, siteUrl: string): string {
  let line = `${n}. **${clean(entry.nickname, NICKNAME_MAX)}** —`;
  let shown = 0;
  for (const article of entry.articles) {
    const link = `[${clean(article.title, TITLE_MAX)}](${siteUrl}/articles/${encodeURIComponent(
      article.id,
    )})`;
    const next = `${line}${shown === 0 ? " " : " · "}${link}`;
    if (shown > 0 && next.length > ENTRY_MAX) break;
    line = next;
    shown++;
  }
  const rest = entry.articles.length - shown;
  return rest > 0 ? `${line} · 외 ${rest}편` : line;
}

/** 채팅에 올릴 발표 자료. 닉네임·글 제목·링크·승인된 질문만 싣는다 */
export function buildRetroMessage(input: RetroMessageInput): RetroMessage {
  const { siteUrl } = input;
  const sessionUrl = `${siteUrl}/${input.meetingSession.replace("-", "/")}`;

  const head = [
    `**${sessionLabel(
      input.retroSession,
    )} 회고 발표 순서** · 모임 ${input.meetingDate}`,
  ];
  if (input.question) {
    head.push(
      "",
      `**이번 달 공통 질문** ${clean(input.question, QUESTION_MAX)}`,
    );
  }

  const entries = groupByMember(input.articles);
  const tail =
    entries.length === 0
      ? [
          "",
          "아직 올라온 글이 없어요. 구두로 발표해도 좋아요.",
          `회차 보기: ${sessionUrl}`,
        ]
      : [
          "",
          "글이 없는 멤버도 구두로 발표할 수 있어요.",
          `회차 보기: ${sessionUrl}`,
        ];

  const fixed = [...head, ...tail].join("\n").length;
  let budget = MESSAGE_MAX - fixed - OVERFLOW_RESERVE;
  const lines: string[] = [];
  for (const [i, entry] of entries.entries()) {
    const line = entryLine(i + 1, entry, siteUrl);
    // 줄바꿈 1자를 포함해서 센다
    if (line.length + 1 > budget) break;
    lines.push(line);
    budget -= line.length + 1;
  }
  if (lines.length < entries.length) {
    lines.push(
      `…외 ${entries.length - lines.length}명은 회차 링크에서 확인해 주세요.`,
    );
  }

  const body = lines.length > 0 ? ["", ...lines] : [];
  return {
    content: [...head, ...body, ...tail].join("\n"),
    allowedMentions: { parse: [] },
  };
}
