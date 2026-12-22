import type { CheckoutConnectionData } from "../components/checkout/chapters/connection-data";
import type { YearReviewEntry, YearReviewShelf } from "../lib/year-review";

const who = "여울";
const entry = (
  name: string,
  month: number,
  title: string,
): YearReviewEntry => ({
  retroId: `demo-${name}-${month}`,
  who: name,
  month,
  title,
  excerpt: "",
  images: [],
});
const answer = (name: string, month: number, text: string) => ({
  who: name,
  answer: text,
  note: "",
  entry: entry(name, month, "공통 질문"),
});
const people = (...names: string[]) =>
  names.map((name) => ({ memberId: `demo-${name}`, who: name }));

const sharedTheme = "일상의 속도를 늦추는 연습";
const drawer: YearReviewShelf = {
  key: "made",
  title: "직접 만든 것",
  by: "연재",
  items: [
    "종이 서가",
    "목재 연필꽂이",
    "천으로 감싼 스케치북",
    "도자기 컵",
  ].map((name, i) => ({
    name,
    meta: "",
    entry: entry(i < 3 ? who : "가람", i + 5, name),
  })),
};

const many: CheckoutConnectionData = {
  person: {
    who,
    overlap: [
      { theme: "서로의 취향", people: people("라온", "가람", "다솜") },
      {
        theme: sharedTheme,
        people: people("라온", "다솜", "나래", "가람", "소담"),
      },
      {
        theme: "공간을 만드는 일",
        people: people("나래", "가람", "다솜", "소담", "온유"),
      },
      { theme: "작은 여행의 기록", people: people("가람", "나래") },
      { theme: "사진 일기", people: people("다솜") },
      { theme: "계절의 소리", people: people("온유", "나래", "라온") },
      { theme: "오래된 물건", people: people("가람", "소담") },
    ],
  },
  shelves: [drawer],
  questions: [
    {
      month: 5,
      question: "어떤 순간에 쉬어 갔나요?",
      answers: [
        answer("가람", 5, "동네를 한 바퀴 걸었어요."),
        answer(who, 5, "창가에서 차를 마셨어요."),
      ],
    },
    {
      month: 6,
      question: "어떤 물건을 샀나요?",
      answers: [answer("나래", 6, "작은 가위를 골랐어요.")],
    },
    {
      month: 8,
      question: "기억에 남은 장소는 어디인가요?",
      answers: [
        answer(who, 8, "좁은 계단을 올라 만난 책방이요."),
        answer("나래", 8, "비가 그친 뒤의 시골 역이요."),
      ],
    },
  ],
};

const few: CheckoutConnectionData = {
  person: {
    who,
    overlap: [
      {
        theme: "도시 산책",
        people: people("나래", "가람", "소담", "온유", "라온"),
      },
      { theme: "저녁의 식탁", people: people("가람", "다솜", "온유", "소담") },
      { theme: "낯선 동네", people: people("가람", "나래") },
      { theme: "집에서 보내는 시간", people: people("다솜") },
    ],
  },
  shelves: [{ ...drawer, items: drawer.items.slice(0, 2) }],
  questions: many.questions.slice(0, 2),
};

export const connectionFixtures = {
  many,
  few,
  single: {
    ...few,
    person: { who, overlap: [{ theme: sharedTheme, people: people("가람") }] },
  },
  none: { person: { who, overlap: [] }, shelves: [], questions: [] },
};
