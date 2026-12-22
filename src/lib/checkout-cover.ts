import type { AvatarConfig } from "../types/index.ts";
import { getArticleAvatar } from "./avatar.ts";
import type { YearReviewPerson } from "./year-review.ts";

export function getCheckoutFace(
  post: { avatar: AvatarConfig | null } | null,
): AvatarConfig | null {
  return post === null ? null : getArticleAvatar(post.avatar);
}

export type CoverTextKind =
  | "word"
  | "number"
  | "quote"
  | "topic"
  | "shelf"
  | "story";

/** 사람별 데이터의 `cover`. 지금 표지는 사진만 쓰고, 예전 초안의 글·달 조각은 건너뛴다 */
export type CoverPiece =
  | {
      kind: "photo";
      src: string;
      size: "large" | "regular" | "small";
      /** 잘릴 때 남길 초점(가로·세로 %). 없으면 가운데 */
      focus?: { x: number; y: number };
    }
  | { kind: "month"; month: number }
  | { kind: CoverTextKind; text: string; label?: string; month?: number };

/** 사진 수로 정하는 표지 틀 (V104): 4장 이상 · 2~3장 · 1장 · 0장 */
export type CoverTier = "full" | "mid" | "one" | "none";

export interface CoverLine {
  text: string;
  /** 카드 앞의 작은 표시. 1년 요약이면 "올해", 대신 쓴 문장이면 그 달 */
  label: string;
  month?: number;
}

export interface CoverPick {
  tier: CoverTier;
  /** checkin-images 객체 경로, 최대 4장 */
  photos: string[];
  /** 사진마다 CSS object-position ("x% y%") */
  positions: string[];
  line: CoverLine | null;
  stats: { value: string; unit: string }[];
}

const MAX_PHOTOS = 4;
const fmt = new Intl.NumberFormat("ko-KR");

export function checkoutCoverPhotos(cover: YearReviewPerson["cover"]) {
  return (cover ?? [])
    .flatMap((piece) => (piece.kind === "photo" ? [piece] : []))
    .slice(0, MAX_PHOTOS);
}

export function pickCover(
  person: Pick<
    YearReviewPerson,
    "cover" | "coverLine" | "numbers" | "themes" | "lines"
  >,
): CoverPick {
  const picked = checkoutCoverPhotos(person.cover);
  const photos = picked.map(({ src }) => src);
  const positions = picked.map(({ focus }) =>
    focus ? `${focus.x}% ${focus.y}%` : "50% 50%",
  );
  const tier: CoverTier =
    photos.length >= 4
      ? "full"
      : photos.length >= 2
        ? "mid"
        : photos.length === 1
          ? "one"
          : "none";
  const { posts, chars, meetings } = person.numbers;
  // 글이 없는 멤버(V148)는 숫자도 한 줄도 없이 제목만 남는다
  if (!posts) return { tier, photos, positions, line: null, stats: [] };
  return {
    tier,
    photos,
    positions,
    line: coverLine(person),
    stats: [
      { value: fmt.format(posts), unit: "편" },
      { value: fmt.format(chars), unit: "자" },
      { value: fmt.format(meetings), unit: "번 모임" },
    ],
  };
}

// owner가 검토한 1년 요약(coverLine)이 없으면 첫 주제의 대표 문장, 그것도 없으면 마지막 한 줄로 대신한다 (V106)
function coverLine(
  person: Pick<YearReviewPerson, "coverLine" | "themes" | "lines">,
): CoverLine | null {
  const summary = person.coverLine?.trim();
  if (summary) return { text: summary, label: "올해" };
  const sentence =
    person.themes.find(({ quote }) => quote)?.quote ?? person.lines.at(-1);
  return sentence
    ? {
        text: sentence.text,
        label: `${sentence.month}월`,
        month: sentence.month,
      }
    : null;
}

/** 바닥 띠 1~11월 (V107). 쓴 달은 그 달 글의 얼굴(숫자 장과 같은 규칙), 안 쓴 달은 null */
export function coverStrip(
  months: number[],
  faces: Partial<Record<number, AvatarConfig | null>> | undefined,
): (AvatarConfig | null)[] {
  return Array.from({ length: 11 }, (_, i) =>
    getCheckoutFace(
      months.includes(i + 1) ? { avatar: faces?.[i + 1] ?? null } : null,
    ),
  );
}
