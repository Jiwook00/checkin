// 체크아웃 마지막 네 장(#332) 개발 미리보기용 가짜 데이터. 이름·문장 모두 지어낸 것이다 (실제 멤버 데이터 금지)
import type { AvatarConfig, VotePoll, VoteResponse } from "../types";
import type { EndData, GroupPost, RecordEntry } from "../lib/checkout-end";
import type { YearReviewPerson } from "../lib/year-review";
import type { CheckoutMember } from "../lib/checkout-members";

export const SEED_NAMES = [
  "가온",
  "나래",
  "다솜",
  "라온",
  "마루",
  "보람",
  "새봄",
  "이든",
] as const;

const id = (i: number) => `seed-member-${i}`;

const FACE: AvatarConfig = {
  color: "teal",
  shape: "blob2",
  eyes: "happy",
  nose: "none",
  mouth: "smile",
};
const FACES: AvatarConfig[] = [
  FACE,
  { ...FACE, color: "orange", shape: "round", eyes: "dots" },
  { ...FACE, color: "pink", shape: "cloud", eyes: "wink" },
  { ...FACE, color: "blue", shape: "bean", eyes: "closed" },
];

/** 달마다 누가 썼는지(멤버 번호). 1~4월 글은 얼굴이 없다 */
const WRITERS: number[][] = [
  [0, 1, 3, 5],
  [0, 1, 2, 3, 5],
  [0, 2, 3, 4, 5],
  [0, 1, 3, 4, 5, 6],
  [0, 1, 2, 3, 5, 7],
  [1, 2, 3, 4, 6],
  [0, 1, 2, 3, 4, 5, 6],
  [0, 1, 2, 3, 5, 6, 7],
  [0, 1, 2, 4, 5, 6],
  [0, 1, 2, 3, 5, 6, 7],
  [0, 1, 2, 3, 4, 5, 6, 7],
];

const RECORDS: [number, string, string][] = [
  [0, "빈칸 없는 달력", "열한 번의 모임 중 열 번 글을 썼다"],
  [1, "맛집 지도", "다녀온 가게 아홉 곳을 알려 줬다"],
  [1, "빈칸 없는 달력", "열한 번의 모임 중 열 번 글을 썼다"],
  [2, "짧은 글의 사람", "한 편에 오십 자로 짧게 썼다"],
  [3, "연장 수집가", "새로 들인 연장을 글마다 적었다"],
  [4, "이사의 해", "봄에 짐을 싸고 가을에 풀었다"],
  [5, "부엌의 사람", "직접 해 먹은 요리를 열일곱 가지 보여 줬다"],
  [6, "노래 선물", "달마다 노래 하나를 골라 왔다"],
  [7, "첫 번째 사람", "모임이 열리기 전에 글을 먼저 올렸다"],
];

const records: RecordEntry[] = RECORDS.map(([i, name, reason]) => ({
  memberId: id(i),
  who: SEED_NAMES[i] ?? "",
  name,
  reason,
}));

const group = (): EndData["group"] => {
  const months: GroupPost[][] = WRITERS.map((ws, m) =>
    ws.map((w) => ({
      memberId: id(w),
      avatar: m < 4 ? null : (FACES[(w + m) % FACES.length] ?? null),
    })),
  );
  return {
    meetings: 11,
    posts: months.reduce((n, m) => n + m.length, 0),
    members: SEED_NAMES.length,
    months,
  };
};

const person = (
  index: number,
  writtenMonths: number[],
  withExtras: boolean,
): YearReviewPerson => ({
  year: 2026,
  memberId: id(index),
  who: SEED_NAMES[index] ?? "",
  first: null,
  numbers: {
    posts: writtenMonths.length,
    chars: writtenMonths.length * 1240,
    months: writtenMonths,
    meetings: 11,
  },
  standout: { firsts: null, comments: null },
  words: withExtras
    ? {
        list: [
          { word: "그래도", count: 14 },
          { word: "천천히", count: 9 },
          { word: "다시", count: 7 },
        ],
        sentences: [],
      }
    : null,
  themes: withExtras
    ? [
        { title: "이사와 새집", months: [3, 4, 11], quote: null },
        { title: "아침 루틴", months: [6, 7], quote: null },
      ]
    : [],
  lines: writtenMonths.map((month) => ({
    month,
    retroId: `seed-retro-${index}-${month}`,
    text: `${month}월에 쓴 한 줄 예시 문장이에요`,
    source: "summary" as const,
  })),
  stories: [],
  overlap: [],
  record: records
    .filter((r) => r.memberId === id(index))
    .map(({ name, reason }) => ({ name, reason })),
});

/** 멤버 고르기 장의 여덟 명 (#371) */
export const SEED_MEMBERS: CheckoutMember[] = SEED_NAMES.map((who, i) => ({
  memberId: id(i),
  who,
  records: records.filter((r) => r.memberId === id(i)).map((r) => r.name),
}));

const base = {
  owner: true,
  records,
  group: group(),
  vote: null,
};

/** 많이 쓴 사람: 열 달, 모든 장이 있다 */
export const SEED_MANY: EndData = {
  ...base,
  me: person(0, [1, 2, 3, 4, 5, 7, 8, 9, 10, 11], true),
};
/** 적게 쓴 사람: 세 달, 자주 쓴 말·주제가 없다. 기록을 둘 받았다 */
export const SEED_FEW: EndData = {
  ...base,
  me: person(1, [2, 6, 7], false),
};

// --- 1월 시간 장 ---------------------------------------------------------------

const POLL: VotePoll = {
  id: "seed-poll",
  type: "offline",
  location: "서울",
  date_from: "2027-01-02",
  date_to: "2027-01-16",
  dates: ["2027-01-16"],
  time_weekday: null,
  time_start: "12:00",
  time_end: "15:00",
  vote_deadline: null,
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
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

export const seedVote = (
  memberId: string,
  responses: VoteResponse[],
  onSend: (hours: number[]) => Promise<{ error: string | null }>,
): NonNullable<EndData["vote"]> => ({
  poll: POLL,
  date: "2027-01-16",
  memberId,
  memberIds: SEED_NAMES.map((_, i) => id(i)),
  members: Object.fromEntries(
    SEED_NAMES.map((n, i) => [id(i), { nickname: n, avatarUrl: null }]),
  ),
  responses,
  onSend,
});

export const seedResponse = (
  memberId: string,
  hours: number[],
): VoteResponse => ({
  id: `seed-response-${memberId}`,
  poll_id: POLL.id,
  member_id: memberId,
  selected_dates: [{ date: "2027-01-16", hours }],
  cannot_attend: false,
  created_at: "2026-12-02T00:00:00Z",
  updated_at: "2026-12-02T00:00:00Z",
});
