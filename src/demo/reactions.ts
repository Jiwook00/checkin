import type { Reaction } from "../types";
import { DEMO_COMMENTS } from "./comments";
import {
  DEMO_MEMBER_IDS,
  findDemoArticle,
  type DemoNickname,
} from "./retrospectives";

const BY: Readonly<Record<string, DemoNickname>> = {
  도: "도토리",
  새: "새벽코더",
  민: "민트",
  구: "구름",
  라: "라떼",
};

// "새👏🏻 민👍"처럼 [멤버 첫 글자 + 이모지]를 공백으로 이은 한 줄. 먼저 쓴 사람이 먼저 눌렀다
// 글(또는 댓글)이 올라오고 몇 시간 뒤에 누른 것으로 만든다
type Reactors = string;

// [글 작성자, 글의 회고 세션, 글에 직접 단 반응]
const ARTICLE_REACTIONS: ReadonlyArray<
  readonly [DemoNickname, string, Reactors]
> = [
  ["도토리", "2026-01", "새👏🏻 민👍 라😄 구👍"],
  ["도토리", "2026-02", "구👍 새👍"],
  ["도토리", "2026-05", "민😂 라🥹 구👏🏻 새👏🏻"],
  ["도토리", "2026-06", "라☕ 새😄 민👍"],
  ["도토리", "2026-07", "구👍 민😂 새👏🏻"],
  ["도토리", "2026-08", "구👍 새🥹 민😂 라😄"],
  ["도토리", "2026-09", "새👍 구👏🏻"],
  ["도토리", "2026-10", "라🥹 민👏🏻 새👍 구😄"],
  ["도토리", "2026-11", "새🥹 라👍 민😄"],
  ["도토리", "2026-12", "새🥹 민🥹 라👏🏻 구👏🏻"],

  ["새벽코더", "2026-01", "도👍 민👏🏻 라😄 구👍"],
  ["새벽코더", "2026-02", "구👍 도👏🏻 민😄"],
  ["새벽코더", "2026-04", "민🥹 라🥹 구👏🏻 도🥹"],
  ["새벽코더", "2026-05", "도😄 민👍"],
  ["새벽코더", "2026-07", "도👏🏻 민🎉 라🎉 구👏🏻 도🎉"],
  ["새벽코더", "2026-08", "구👍 라🥹 도👍"],
  ["새벽코더", "2026-10", "민👍 도🥹 라😄"],
  ["새벽코더", "2026-11", "구👏🏻 도👍"],
  ["새벽코더", "2026-12", "라🥹 민🥹 도👏🏻 구👏🏻"],

  ["민트", "2026-01", "새😂 구👍 도👍"],
  ["민트", "2026-03", "도👏🏻 새👍 라👍 구👏🏻"],
  ["민트", "2026-04", "라👏🏻 도👍 구🏃 새😄"],
  ["민트", "2026-05", "구👏🏻 새🎉 도👍 라👍"],
  ["민트", "2026-06", "라🥹 새😄"],
  ["민트", "2026-08", "구😄 새🏃 도👍"],
  ["민트", "2026-09", "도👍 새👍"],
  ["민트", "2026-10", "새🎉 도🎉 라🎉 구👏🏻 도👏🏻"],
  ["민트", "2026-12", "구👏🏻 라🥹 새😄 도🥹"],

  ["구름", "2026-02", "새👍 도👍 민👍"],
  ["구름", "2026-03", "민😂 라👍 도👍 새👏🏻"],
  ["구름", "2026-04", "새👏🏻 라👍 민👍 도👍"],
  ["구름", "2026-05", "도👍 라😄"],
  ["구름", "2026-07", "도🥹 라👍"],
  ["구름", "2026-08", "민🥹 새😄 라😄 도👏🏻"],
  ["구름", "2026-09", "새👍 도👍"],
  ["구름", "2026-12", "도👏🏻 민👍 라🥹 새👏🏻"],

  ["라떼", "2026-01", "구👍 도👍 새☕"],
  ["라떼", "2026-03", "새🥹 구👍 도👏🏻"],
  ["라떼", "2026-04", "민😂 도☕ 구👍 새😄"],
  ["라떼", "2026-05", "새🥹 민🥹 도🥹 구👍"],
  ["라떼", "2026-06", "구👍 도☕ 민😄"],
  ["라떼", "2026-07", "민😄 새🥹 도☕"],
  ["라떼", "2026-10", "민😂 도👍 구👍"],
  ["라떼", "2026-11", "구👍 도☕"],
  ["라떼", "2026-12", "새🥹 구👏🏻 민☕ 도🥹"],
];

// [글 작성자, 글의 회고 세션, 댓글 작성자, 그 댓글(그 글에 달린 첫 댓글)에 단 반응]
const COMMENT_REACTIONS: ReadonlyArray<
  readonly [DemoNickname, string, DemoNickname, Reactors]
> = [
  ["도토리", "2026-01", "새벽코더", "도👍 라😄"],
  ["도토리", "2026-08", "구름", "도🥹 새😄"],
  ["도토리", "2026-12", "새벽코더", "도🥹 민🥹"],
  ["새벽코더", "2026-04", "민트", "새🥹 도👍"],
  ["새벽코더", "2026-07", "도토리", "새😂 라😂 민😂"],
  ["새벽코더", "2026-12", "라떼", "새🥹 민🥹"],
  ["민트", "2026-10", "새벽코더", "민😂 도👍"],
  ["구름", "2026-03", "민트", "구😂 새😂"],
  ["구름", "2026-04", "새벽코더", "구👍 도👍"],
  ["라떼", "2026-05", "새벽코더", "라🥹 도🥹"],
  ["라떼", "2026-07", "민트", "라😄 새😄"],
];

const HOUR_MS = 3_600_000;

function parse(reactors: Reactors): Array<[DemoNickname, string]> {
  return reactors.split(" ").map((token) => {
    const [initial, ...emoji] = Array.from(token);
    const by = BY[initial ?? ""];
    if (!by || emoji.length === 0)
      throw new Error(`예시 반응을 읽을 수 없어요: ${token}`);
    return [by, emoji.join("")];
  });
}

interface RawReaction {
  target_type: Reaction["target_type"];
  target_id: string;
  member: DemoNickname;
  emoji: string;
  created_at: string;
}

function build(
  targetType: Reaction["target_type"],
  targetId: string,
  targetCreatedAt: string,
  reactors: Reactors,
): RawReaction[] {
  return parse(reactors).map(([member, emoji], k) => ({
    target_type: targetType,
    target_id: targetId,
    member,
    emoji,
    created_at: new Date(
      Date.parse(targetCreatedAt) + (4 + k * 5) * HOUR_MS,
    ).toISOString(),
  }));
}

const RAW: RawReaction[] = [
  ...ARTICLE_REACTIONS.flatMap(([author, session, reactors]) => {
    const article = findDemoArticle(author, session);
    return build("retrospective", article.id, article.created_at, reactors);
  }),
  ...COMMENT_REACTIONS.flatMap(([author, session, by, reactors]) => {
    const article = findDemoArticle(author, session);
    const comment = DEMO_COMMENTS.find(
      (c) =>
        c.retrospective_id === article.id &&
        c.member_id === DEMO_MEMBER_IDS[by],
    );
    if (!comment)
      throw new Error(`예시 댓글이 없어요: ${author} ${session} ${by}`);
    return build("comment", comment.id, comment.created_at, reactors);
  }),
];

// 반응 목록. DB의 반응 쿼리처럼 created_at 오름차순이다
export const DEMO_REACTIONS: Reaction[] = RAW.sort(
  (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
).map(
  (raw, index): Reaction => ({
    id: `00000000-0000-4000-d000-${String(index + 1).padStart(12, "0")}`,
    target_type: raw.target_type,
    target_id: raw.target_id,
    member_id: DEMO_MEMBER_IDS[raw.member],
    emoji: raw.emoji,
    created_at: raw.created_at,
    checkin_members: { nickname: raw.member },
  }),
);
