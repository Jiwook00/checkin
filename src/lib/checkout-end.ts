// 체크아웃 마지막 네 장의 규칙 (#332): 나의 기록 · 모임 · 한 장 요약 · 1월 시간
//
// 장 컴포넌트(components/checkout/chapters/)가 쓰는 데이터 모양과 순수 계산을 여기 둔다.
// `EndData`는 장 목록을 조립하는 쪽(#329)이 만들어 넘기는 값의 일부분이다. 틀(`ChapterDef<D>`)이 데이터 모양을
// 모르는 제네릭이라, 이 모양을 포함하는 더 큰 D에 그대로 꽂힌다.
import type { AvatarConfig, VotePoll, VoteResponse } from "../types";
import type { MemberInfo } from "./vote";
import type { YearReviewPerson } from "./year-review";

/** 나의 기록 한 건. 한 사람이 둘을 받으면 같은 memberId로 두 건이다 */
export type RecordEntry = {
  memberId: string;
  who: string;
  name: string;
  reason: string;
};

/** 모임 장의 글 하나. avatar가 null이면 이달의 얼굴이 생기기 전 글(회색 기본 얼굴) */
export type GroupPost = { memberId: string; avatar: AvatarConfig | null };

export type GroupData = {
  meetings: number;
  posts: number;
  members: number;
  /** 1월부터 11월까지 11칸. 달마다 그달 글 */
  months: GroupPost[][];
};

/** 1월 시간 장에 넣는 시간 고르기 부품의 입력 (#367) */
export type JanuaryVote = {
  poll: VotePoll;
  date: string;
  memberId: string;
  memberIds: string[];
  members: Record<string, MemberInfo>;
  responses: VoteResponse[];
  onSend: (hours: number[]) => Promise<{ error: string | null }>;
};

export type EndData = {
  /** 이 체크아웃의 주인 */
  me: YearReviewPerson;
  /** 로그인한 사람이 주인 본인이다. false면 남의 체크아웃 보기라 1월 시간 장이 없다 */
  owner: boolean;
  records: RecordEntry[];
  group: GroupData;
  /** 열린 투표에 1월 날짜가 있을 때만. 없으면 1월 시간 장이 빠진다 */
  vote: JanuaryVote | null;
};

export const RECORD_EXPLAIN =
  "모임 여덟 명이 서로에게 하나씩 붙여 준, 별명 같은 기록이에요.";

export type RecordPair = {
  name: string;
  reason: string;
  /** 같은 기록을 같이 받은 다른 사람들 */
  sharedWith: string[];
};

export type RecordCard = {
  memberId: string;
  who: string;
  mine: boolean;
  pairs: RecordPair[];
};

/** 주인의 카드가 맨 앞, 나머지는 기록이 놓인 순서. 한 사람이 받은 둘은 한 카드에 쌓는다 */
export function recordCards(
  records: readonly RecordEntry[],
  ownerId: string,
): RecordCard[] {
  const cards = new Map<string, RecordCard>();
  for (const r of records) {
    const card = cards.get(r.memberId) ?? {
      memberId: r.memberId,
      who: r.who,
      mine: r.memberId === ownerId,
      pairs: [],
    };
    card.pairs.push({
      name: r.name,
      reason: r.reason,
      sharedWith: records
        .filter((o) => o.name === r.name && o.memberId !== r.memberId)
        .map((o) => o.who),
    });
    cards.set(r.memberId, card);
  }
  const all = [...cards.values()];
  return [...all.filter((c) => c.mine), ...all.filter((c) => !c.mine)];
}

export const hasRecord = (d: Pick<EndData, "records" | "me">) =>
  d.records.some((r) => r.memberId === d.me.memberId);

/** 올해 쓴 글이 있는 사람만 숫자·요약 장을 본다. 없으면 표지 → 모임 → 1월 시간만 (#370) */
export const hasOwnPosts = (d: { me: { numbers: { months: number[] } } }) =>
  d.me.numbers.months.length > 0;

export const hasGroup = (d: Pick<EndData, "group">) => d.group.posts > 0;

export const hasJanuary = (d: Pick<EndData, "vote" | "owner">) =>
  d.owner && d.vote !== null;

/** 11칸 중 주인의 글이 있는 칸의 얼굴. 글이 없는 달은 null */
export function ownMonthFaces(
  group: GroupData,
  memberId: string,
): (GroupPost | null)[] {
  return Array.from({ length: 11 }, (_, i) => {
    return group.months[i]?.find((p) => p.memberId === memberId) ?? null;
  });
}

/** 한 장 요약에 싣는 한 줄: 많아도 셋, 처음·가운데·끝에서 하나씩 */
export function summaryLines<T>(lines: readonly T[]): T[] {
  if (lines.length <= 3) return [...lines];
  const mid = Math.floor((lines.length - 1) / 2);
  return lines.filter((_, i) => i === 0 || i === mid || i === lines.length - 1);
}

export type SummaryRows = {
  numbers: {
    posts: number;
    chars: number;
    meetings: number;
    monthsWritten: number;
  };
  months: number[];
  words: string | null;
  themes: string | null;
  lines: { month: number; text: string }[];
  record: string | null;
};

/**
 * 이 체크아웃에 나오는 다른 멤버 이름(기록·겹친 사람). 한 글자 이름은 낱말 속 글자와 겹쳐서 뺀다.
 * 한 장 요약·공유 이미지는 이 이름이 든 항목을 싣지 않는다 (#369)
 */
export function otherNames(d: Pick<EndData, "me" | "records">): string[] {
  const names = new Set<string>([
    ...d.records.map((r) => r.who),
    ...d.me.overlap.flatMap((o) => o.people.map((p) => p.who)),
  ]);
  names.delete(d.me.who);
  return [...names].filter((n) => n.length >= 2);
}

/** 한 장 요약에 들어가는 내용. 다른 사람 이름(`others`)이 든 항목은 뺀다 */
export function summaryRows(
  me: YearReviewPerson,
  others: readonly string[] = [],
): SummaryRows {
  const clean = (text: string) => !others.some((n) => text.includes(n));
  const join = (list: string[]) => {
    const kept = list.filter(clean);
    return kept.length ? kept.join(" · ") : null;
  };
  return {
    numbers: {
      posts: me.numbers.posts,
      chars: me.numbers.chars,
      meetings: me.numbers.meetings,
      monthsWritten: me.numbers.months.length,
    },
    months: me.numbers.months,
    words: me.words ? join(me.words.list.map((w) => w.word)) : null,
    themes: join(me.themes.map((t) => t.title)),
    lines: summaryLines(me.lines.filter((l) => clean(l.text))).map((l) => ({
      month: l.month,
      text: l.text,
    })),
    record: me.record ? join(me.record.map((r) => r.name)) : null,
  };
}
