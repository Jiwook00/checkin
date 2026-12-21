import { getArticleAvatar } from "../lib/avatar";
import type { CheckoutData } from "../components/checkout/checkout-chapters";

export function checkoutFixture(profile: string | null): CheckoutData {
  const many = profile === "many" || profile === null;
  const months = many ? Array.from({ length: 10 }, (_, i) => i + 1) : [1, 6];
  const photos =
    profile === "no-photo"
      ? undefined
      : ([
          { kind: "photo", size: "large", src: "/galpi/holding-pencil.png" },
          { kind: "photo", size: "large", src: "/galpi/peeking-out.png" },
        ] as const);
  const memberId = "seed";
  return {
    memberId,
    activePoll: null,
    group: null,
    photoUrl: (path) => path,
    articles: months.map((month) => ({
      id: String(month),
      member_id: memberId,
      title: "화분을 돌본 날",
      source_url: null,
      source_type: "other",
      content_type: "written",
      parse_status: null,
      preview: null,
      session: `2026-${String(month).padStart(2, "0")}`,
      presentation_order: null,
      avatar: month < 5 ? null : { ...getArticleAvatar(null), color: "green" },
      created_at: "",
      updated_at: "",
      checkin_members: null,
    })),
    person: {
      year: 2026,
      memberId,
      who: many ? "도토리" : "새싹",
      first: {
        month: 1,
        retroId: "1",
        title: "창가의 화분",
        text: "작은 화분을 창가에 옮겼다.",
      },
      numbers: {
        posts: many ? 12 : 2,
        chars: many ? 12345 : 890,
        months,
        meetings: 11,
      },
      standout: {
        firsts: many ? { count: 3, meetings: 11 } : null,
        comments: many ? { count: 8, since: "2026-06" } : null,
      },
      words: { list: [{ word: "물주기", count: 4 }], sentences: [] },
      themes: [{ title: "식물 돌보기", months, quote: null }],
      lines: [
        {
          month: 1,
          retroId: "1",
          text: "창가에 새 잎이 났다.",
          source: "original",
        },
      ],
      stories: [],
      overlap: [],
      record: null,
      cover: photos
        ? [
            ...photos,
            { kind: "quote", text: "창가에 새 잎이 났다." },
            { kind: "word", text: "물주기" },
            { kind: "number", text: many ? "12편" : "2편" },
            { kind: "topic", text: "식물 돌보기" },
            { kind: "shelf", text: "주말의 수프" },
          ]
        : undefined,
    },
  };
}
