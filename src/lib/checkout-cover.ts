import type { AvatarConfig } from "../types/index.ts";
import { getArticleAvatar } from "./avatar.ts";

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

export type CoverPiece =
  | { kind: "photo"; src: string; size: "large" | "regular" | "small" }
  | { kind: "month"; month: number }
  | { kind: CoverTextKind; text: string; label?: string; month?: number };

const TEXT_ORDER: CoverTextKind[] = [
  "quote",
  "number",
  "word",
  "topic",
  "story",
  "shelf",
];

/**
 * 그 사람 데이터로 표지 조각을 모은다. 같은 조각은 되풀이하지 않고, 모자라면 모자란 대로 둔다
 * (자리가 남으면 종이 바탕). 달 조각은 쓴 달마다 한 번이다.
 */
export function coverPieces(
  input: {
    months: number[];
    numbers: (string | { text: string; label?: string })[];
    words: string[];
    quotes: (string | { text: string; month?: number })[];
    topics: string[];
    shelves: (string | { text: string; label?: string })[];
    stories?: string[];
  },
  photos: { src: string; size: "use" | "small" }[],
): CoverPiece[] {
  const pieces: CoverPiece[] = [];
  let large = 0;
  for (const photo of photos.slice(0, 8)) {
    pieces.push({
      kind: "photo",
      src: photo.src,
      size:
        photo.size === "small" ? "small" : large++ < 2 ? "large" : "regular",
    });
  }

  const groups: Record<CoverTextKind, CoverPiece[]> = {
    quote: [],
    number: [],
    word: [],
    topic: [],
    story: [],
    shelf: [],
  };
  const seen = new Set<string>();
  function add(
    kind: CoverTextKind,
    value: string | { text: string; label?: string; month?: number },
  ) {
    const item = typeof value === "string" ? { text: value } : value;
    const text = item.text.trim();
    if (!text || seen.has(`${kind}:${text}`)) return;
    seen.add(`${kind}:${text}`);
    groups[kind].push({ ...item, kind, text } as CoverPiece);
  }
  input.quotes.forEach((value) => add("quote", value));
  input.numbers.forEach((value) => add("number", value));
  input.words.forEach((value) => add("word", value));
  input.topics.forEach((value) => add("topic", value));
  (input.stories ?? []).forEach((value) => add("story", value));
  input.shelves.forEach((value) => add("shelf", value));

  const months = [...new Set(input.months)].sort((a, b) => a - b);
  let nextMonth = 0;
  // 달 조각은 앞쪽(제목 옆 자리)에 둘 몫을 남기고, 다섯 조각마다 하나씩 섞는다.
  let count = 0;
  for (let round = 0; ; round++) {
    let added = false;
    for (const kind of TEXT_ORDER) {
      const piece = groups[kind][round];
      if (!piece) continue;
      pieces.push(piece);
      added = true;
      if (++count % 5 === 0 && months[nextMonth] !== undefined)
        pieces.push({ kind: "month", month: months[nextMonth++]! });
    }
    if (!added) break;
  }
  for (; nextMonth < months.length; nextMonth++)
    pieces.push({ kind: "month", month: months[nextMonth]! });
  return pieces;
}

type CoverSlot = { width: number; height: number; monthOnly?: boolean };

export function fitCoverPieces(
  pieces: CoverPiece[],
  slots: CoverSlot[],
): (CoverPiece | null)[] {
  const open = [...pieces];
  const placed: (CoverPiece | null)[] = slots.map(() => null);
  function take(index: number, matches: (piece: CoverPiece) => boolean) {
    const next = open.findIndex(matches);
    if (next !== -1) placed[index] = open.splice(next, 1)[0]!;
  }
  const short = (piece: CoverPiece) =>
    piece.kind === "month" || piece.kind === "word" || piece.kind === "number";
  const spacious = slots
    .map(({ width, height }, i) => ({ i, area: width * height, height }))
    .filter(({ height }) => height >= 60)
    .sort((a, b) => b.area - a.area);
  for (const { i } of spacious.slice(0, 2))
    take(i, (piece) => piece.kind === "photo" && piece.size === "large");
  slots.forEach(({ monthOnly }, i) => {
    if (monthOnly) take(i, (piece) => piece.kind === "month");
  });
  slots.forEach(({ height, monthOnly }, i) => {
    if (height < 60 && !monthOnly) take(i, short);
  });
  const smallSlots = spacious.filter(({ i }) => placed[i] === null).reverse();
  for (const { i } of smallSlots)
    take(i, (piece) => piece.kind === "photo" && piece.size === "small");
  slots.forEach(({ height }, i) => {
    if (height >= 60 && placed[i] === null) take(i, () => true);
  });
  return placed;
}
