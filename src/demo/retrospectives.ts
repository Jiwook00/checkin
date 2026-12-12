import { makeRecordPreview } from "../lib/record";
import type { Retrospective, RetrospectiveBody } from "../types";
import { DOTORI_DRAFTS } from "./drafts/dotori";
import { GUREUM_DRAFTS } from "./drafts/gureum";
import { LATTE_DRAFTS } from "./drafts/latte";
import { MINT_DRAFTS } from "./drafts/mint";
import { SAEBYEOKCODER_DRAFTS } from "./drafts/saebyeokcoder";
import type { ArticleDraft } from "./drafts/types";
import { DEMO_MEMBERS } from "./members";

type DemoMemberRow = (typeof DEMO_MEMBERS)[number];

export type DemoNickname = DemoMemberRow["nickname"];

function memberId(nickname: DemoNickname): string {
  const member = DEMO_MEMBERS.find((row) => row.nickname === nickname);
  if (!member) throw new Error(`예시 멤버가 없어요: ${nickname}`);
  return member.id;
}

// 닉네임 → 가상 멤버 id. 멤버 정보는 members.ts(#293)가 갖고 있다
export const DEMO_MEMBER_IDS: Readonly<Record<DemoNickname, string>> = {
  도토리: memberId("도토리"),
  새벽코더: memberId("새벽코더"),
  민트: memberId("민트"),
  구름: memberId("구름"),
  라떼: memberId("라떼"),
};

// 멤버마다 쓰는 블로그. 모두 실제로 열리지 않는 가상 주소(.example)다
const AUTHORS: ReadonlyArray<{
  nickname: DemoNickname;
  sourceType: Retrospective["source_type"];
  urlBase: string;
  drafts: readonly ArticleDraft[];
}> = [
  {
    nickname: "도토리",
    sourceType: "notion",
    urlBase: "https://acorn.notion.example/retro-",
    drafts: DOTORI_DRAFTS,
  },
  {
    nickname: "새벽코더",
    sourceType: "tistory",
    urlBase: "https://dawncoder.tistory.example/retro-",
    drafts: SAEBYEOKCODER_DRAFTS,
  },
  {
    nickname: "민트",
    sourceType: "other",
    urlBase: "https://mintlog.example/retro-",
    drafts: MINT_DRAFTS,
  },
  {
    nickname: "구름",
    sourceType: "notion",
    urlBase: "https://cloudnote.notion.example/retro-",
    drafts: GUREUM_DRAFTS,
  },
  {
    nickname: "라떼",
    sourceType: "other",
    urlBase: "https://latte-notes.example/retro-",
    drafts: LATTE_DRAFTS,
  },
];

// 모임에 올린 날(at)이 속한 달의 한 달 전이 회고 세션이다 (2026-02 모임 → 세션 2026-01)
function sessionOf(at: string): string {
  const year = Number(at.slice(0, 4));
  const month = Number(at.slice(5, 7));
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
}

const toIso = (at: string) => `${at.replace(" ", "T")}:00+09:00`;

interface DemoArticle {
  draft: ArticleDraft;
  author: (typeof AUTHORS)[number];
}

// 올린 순서(같으면 작성자 순)로 늘어놓고 id와 모임 안 발표 순서를 붙인다
const ARTICLES: DemoArticle[] = AUTHORS.flatMap((author) =>
  author.drafts.map((draft) => ({ draft, author })),
).sort(
  (a, b) =>
    a.draft.at.localeCompare(b.draft.at) ||
    a.author.nickname.localeCompare(b.author.nickname),
);

const orderInMeeting = new Map<string, number>();
const articleId = (index: number) =>
  `00000000-0000-4000-b000-${String(index + 1).padStart(12, "0")}`;

// 목록 칸. DB의 글 목록 쿼리처럼 created_at 내림차순이다.
// preview는 본문에서 계산하고, 참여 신호는 engagement.ts가 댓글·반응에서 계산한다
export const DEMO_RETROSPECTIVES: Retrospective[] = ARTICLES.map(
  ({ draft, author }, index): Retrospective => {
    const session = sessionOf(draft.at);
    const meeting = draft.at.slice(0, 7);
    const order = (orderInMeeting.get(meeting) ?? 0) + 1;
    orderInMeeting.set(meeting, order);
    const createdAt = toIso(draft.at);
    return {
      id: articleId(index),
      member_id: DEMO_MEMBER_IDS[author.nickname],
      title: draft.title,
      source_url: `${author.urlBase}${session}`,
      source_type: author.sourceType,
      content_type: "url",
      parse_status: "ok",
      preview: makeRecordPreview(draft.content),
      session,
      presentation_order: order,
      avatar: draft.face,
      created_at: createdAt,
      updated_at: createdAt,
      checkin_members: { nickname: author.nickname, avatar_url: null },
    };
  },
).reverse();

// 본문 칸. 읽기 화면을 열 때 id로 받는다 (#278). 평문 마크다운이고 content_html은 없다
export const DEMO_RETROSPECTIVE_BODIES: Record<string, RetrospectiveBody> =
  Object.fromEntries(
    ARTICLES.map(({ draft }, index) => [
      articleId(index),
      {
        id: articleId(index),
        content_html: null,
        content_markdown: draft.content,
      },
    ]),
  );

// 작성자와 회고 세션("2026-01")으로 글을 찾는다. 댓글·반응 초안이 글을 가리킬 때 쓴다
export function findDemoArticle(
  nickname: DemoNickname,
  session: string,
): Retrospective {
  const found = DEMO_RETROSPECTIVES.find(
    (r) => r.member_id === DEMO_MEMBER_IDS[nickname] && r.session === session,
  );
  if (!found) throw new Error(`예시 글이 없어요: ${nickname} ${session}`);
  return found;
}
