import type { AvatarConfig } from "../types/index.ts";
import { getArticleAvatar } from "./avatar.ts";

export function getCheckoutFace(
  post: { avatar: AvatarConfig | null } | null,
): AvatarConfig | null {
  return post === null ? null : getArticleAvatar(post.avatar);
}

export type CoverPiece =
  | { kind: "photo"; src: string; size: "large" | "regular" | "small" }
  | { kind: "month"; month: number }
  | { kind: "word" | "number" | "quote" | "topic" | "shelf"; text: string };

export function coverPieces(
  input: {
    months: number[];
    numbers: string[];
    words: string[];
    quotes: string[];
    topics: string[];
    shelves: string[];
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

  const textGroups = [
    ["quote", input.quotes],
    ["number", input.numbers],
    ["word", input.words],
    ["topic", input.topics],
    ["shelf", input.shelves],
  ] as const;
  for (let i = 0; i < 4; i++) {
    for (const [kind, texts] of textGroups) {
      const text = texts[i]?.trim();
      if (text) pieces.push({ kind, text });
    }
    const month = input.months[i];
    if (month) pieces.push({ kind: "month", month });
  }
  const months = input.months.length ? input.months : [1];
  for (let i = 0; pieces.length < 22; i++) {
    const month = months[i % months.length]!;
    pieces.push({ kind: "month", month });
  }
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
