import { SEED_MANY, SEED_FEW, SEED_MEMBERS } from "./checkout-end-seed";
import { connectionFixtures } from "./checkout-connection-fixtures";
import { SEED_HEAVY, SEED_LIGHT } from "./checkout-person-fixtures";
import { getArticleAvatar } from "../lib/avatar";
import { checkoutFaces } from "../lib/checkout-faces";
import type { CheckoutData } from "../components/checkout/checkout-chapters";

export function checkoutFixture(profile: string | null): CheckoutData {
  const many = profile === "many" || profile === null;
  const months = many ? Array.from({ length: 10 }, (_, i) => i + 1) : [1, 6];
  // 표지 틀(V104): many는 사진 4장(꽉 참), mid는 3장(보통), few는 1장(한 장), no-photo는 0장
  const photos =
    profile === "no-photo"
      ? undefined
      : (
          [
            "/galpi/holding-pencil.png",
            "/galpi/peeking-out.png",
            "/galpi/waving-hello.png",
            "/galpi/offering-letter.png",
          ] as const
        )
          .slice(0, many ? 4 : profile === "mid" ? 3 : 1)
          .map((src) => ({
            kind: "photo" as const,
            size: "large" as const,
            src,
          }));
  const end = many ? SEED_MANY : SEED_FEW;
  const memberId = end.me.memberId;
  const connections = many ? connectionFixtures.many : connectionFixtures.few;
  const data: CheckoutData = {
    memberId,
    viewerId: memberId,
    members: SEED_MEMBERS,
    activePoll: null,
    ...end,
    shelves: connections.shelves,
    questions: connections.questions,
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
      who: connections.person.who,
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
      overlap: connections.person.overlap,
      record: null,
      cover: photos,
      // 가짜 1년 요약. few는 비워서 주제 문장으로 대신하는 경우를 본다 (V106)
      coverLine: many
        ? "창가 화분을 하나씩 늘리며 물 주는 날을 적었다"
        : undefined,
    },
  };
  const personSeed =
    profile === "person-many"
      ? SEED_HEAVY
      : profile === "person-few"
        ? SEED_LIGHT
        : null;
  if (personSeed) return { ...data, ...personSeed, shelves: [], questions: [] };

  // 기본 프로필에서도 뒤 장을 이어서 볼 수 있게, 같은 달의 시드만 사용한다.
  const seed = many ? SEED_HEAVY.person : SEED_LIGHT.person;
  data.person.words = {
    ...seed.words!,
    sentences: seed.words!.sentences.filter(({ month }) =>
      months.includes(month),
    ),
  };
  data.person.themes = seed.themes.filter(
    ({ quote }) => quote && months.includes(quote.month),
  );
  data.person.lines = seed.lines.filter(({ month }) => months.includes(month));
  data.person.stories = seed.stories.filter(
    ({ from, to }) => months.includes(from.month) && months.includes(to.month),
  );
  const faces = checkoutFaces(data.person, data.articles);
  const groupMonths = data.group.months.map((posts, i) => [
    ...posts.filter((post) => post.memberId !== memberId),
    ...(months.includes(i + 1)
      ? [{ memberId, avatar: faces[i + 1] ?? null }]
      : []),
  ]);
  return {
    ...data,
    me: data.person,
    records: data.records.map((record) =>
      record.memberId === memberId
        ? { ...record, who: data.person.who }
        : record,
    ),
    group: {
      ...data.group,
      months: groupMonths,
      posts: groupMonths.flat().length,
    },
    faces,
  };
}
