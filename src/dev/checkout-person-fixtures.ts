import type { PersonData } from "../components/checkout/chapters";
import type { AvatarConfig } from "../types";
import type { YearReviewPerson } from "../lib/year-review";

// 체크아웃 사람별 장(#330)의 개발용 시드. 이름·문장은 모두 지어낸 것이다(실제 멤버 글 금지).
const s = (month: number, text: string) => ({
  month,
  retroId: `seed-${month}`,
  text,
});

const base: Omit<YearReviewPerson, "words" | "themes" | "lines" | "stories"> = {
  year: 2026,
  memberId: "seed",
  who: "가나",
  first: null,
  numbers: { posts: 11, chars: 9000, months: [], meetings: 11 },
  standout: { firsts: null, comments: null },
  overlap: [],
  record: null,
};

const wordSentences = [
  [1, "산책", "퇴근길에 한 정거장 먼저 내려 산책을 했다"],
  [2, "산책", "눈이 와서 산책이 짧아졌다"],
  [3, "커피", "새로 연 가게의 커피는 신맛이 또렷했다"],
  [4, "기록", "하루를 기록하는 일이 숙제처럼 느껴졌다"],
  [6, "산책", "비 오는 날의 산책은 생각보다 괜찮았다"],
  [8, "기록", "기록해 두지 않으면 금방 흐려진다는 걸 알았다"],
  [10, "커피", "집에서 내린 커피가 처음으로 맛있었다"],
] as const;

const heavy: PersonData["person"] = {
  ...base,
  numbers: {
    ...base.numbers,
    months: Array.from({ length: 11 }, (_, i) => i + 1),
  },
  words: {
    list: [
      { word: "산책", count: 14 },
      { word: "커피", count: 9 },
      { word: "기록", count: 7 },
    ],
    sentences: wordSentences.map(([month, word, text]) => ({
      ...s(month, text),
      word,
      mark: word,
    })),
  },
  themes: [
    {
      title: "걷기와 산책",
      months: [1, 2, 3, 4, 5, 6, 7, 8],
      quote: s(6, "비 오는 날의 산책은 생각보다 괜찮았다"),
    },
    {
      title: "집에서 내리는 커피",
      months: [3, 5, 7, 9, 10, 11],
      quote: s(10, "집에서 내린 커피가 처음으로 맛있었다"),
    },
    {
      title: "기록하는 습관",
      months: [4, 8, 9, 11],
      quote: s(8, "기록해 두지 않으면 금방 흐려진다는 걸 알았다"),
    },
    {
      title: "이사 준비",
      months: [5, 6, 7],
      quote: s(7, "상자를 열 개째 쌓고 나서야 실감이 났다"),
    },
    {
      title: "새로 배운 요리",
      months: [9, 10],
      quote: s(9, "불 조절이 전부라는 말이 이제야 들렸다"),
    },
  ],
  lines: [
    "아침 걷기로 한 해를 시작했다",
    "눈길에서 넘어질 뻔한 이야기",
    "새로 연 커피 가게를 찾았다",
    "기록이 숙제처럼 느껴진 달",
    "상자를 쌓기 시작했다",
    "비 오는 날에도 걸었다",
    "이사 날짜가 정해졌다",
    "흐려지기 전에 적어 두기로 했다",
    "불 조절을 배우는 중",
    "집에서 내린 커피가 맛있었다",
    "올해 쓴 글을 다시 읽어 봤다",
  ].map((text, i) => ({ ...s(i + 1, text), source: "summary" as const })),
  stories: [
    {
      title: "걷기가 습관이 되기까지",
      steps: [
        { month: 1, text: "한 정거장 먼저 내리기" },
        { month: 3, text: "주말 코스 만들기" },
        { month: 6, text: "비 오는 날에도" },
        { month: 9, text: "하루 만 보" },
      ],
      from: s(1, "퇴근길에 한 정거장 먼저 내려 걸어 보기로 했다"),
      to: s(9, "이제 걷지 않은 날이 어색하다"),
    },
    {
      title: "커피 한 잔의 변화",
      steps: [
        { month: 3, text: "가게 커피" },
        { month: 10, text: "집에서 내리기" },
      ],
      from: s(3, "새로 연 가게의 커피는 신맛이 또렷했다"),
      to: s(10, "집에서 내린 커피가 처음으로 맛있었다"),
    },
  ],
};

const light: PersonData["person"] = {
  ...base,
  who: "다라",
  numbers: { posts: 3, chars: 1500, months: [2, 5, 6], meetings: 11 },
  words: {
    list: [
      { word: "책상", count: 3 },
      { word: "정리", count: 2 },
    ],
    sentences: [
      {
        ...s(2, "책상 위를 비우는 데 이틀이 걸렸다"),
        word: "책상",
        mark: "책상",
      },
      {
        ...s(5, "정리가 끝나자 책상이 넓어 보였다"),
        word: "정리",
        mark: "정리",
      },
    ],
  },
  themes: [
    {
      title: "책상 앞 시간",
      months: [2, 5, 6],
      quote: s(5, "정리가 끝나자 책상이 넓어 보였다"),
    },
  ],
  lines: [
    { ...s(2, "책상을 비웠다"), source: "original" as const },
    { ...s(5, "정리가 끝난 날"), source: "summary" as const },
    { ...s(6, "넓어진 책상에 앉았다"), source: "summary" as const },
  ],
  stories: [
    {
      title: "책상을 되찾기까지",
      steps: [
        { month: 2, text: "비우기" },
        { month: 6, text: "다시 앉기" },
      ],
      from: s(2, "책상 위를 비우는 데 이틀이 걸렸다"),
      to: s(6, "넓어진 책상에 앉아 오랜만에 글을 썼다"),
    },
  ],
};

const face = (
  color: AvatarConfig["color"],
  eyes: AvatarConfig["eyes"],
): AvatarConfig => ({
  color,
  shape: "round",
  eyes,
  nose: "none",
  mouth: "smile",
});

// 5월부터 이달의 얼굴이 있고, 그 전 글은 회색 기본 얼굴이다
const faces: PersonData["faces"] = {
  5: face("yellow", "happy"),
  6: face("blue", "dots"),
  7: face("green", "wink"),
  8: face("orange", "happy"),
  9: face("pink", "dots"),
  10: face("teal", "happy"),
  11: face("purple", "sparkle"),
};

export const SEED_HEAVY: PersonData = { person: heavy, faces };
export const SEED_LIGHT: PersonData = {
  person: light,
  faces: { 5: faces[5]!, 6: faces[6]! },
};
