import type { AvatarColor, AvatarConfig, AvatarShape } from "../../types";

// 글 초안 한 편. 작성자는 파일(멤버)이 정하고, 모임 달·세션·원문 주소·발표 순서는
// retrospectives.ts가 올린 날(at)에서 만든다. 본문(content)은 평문 마크다운이고 400~800자다
export interface ArticleDraft {
  // 글을 올린 때 "2026-02-03 22:10" (한국 시간). 모임 날짜 전, 모임 달 안이다
  at: string;
  title: string;
  face: AvatarConfig;
  content: string;
}

type FaceParts = Omit<AvatarConfig, "color" | "shape">;

// 글마다 고르는 감정 얼굴. 파츠 조합 하나가 감정 하나다
export const MOODS = {
  proud: {
    eyes: "happy",
    nose: "none",
    mouth: "grin",
    cheeks: "blush",
    extra: "sparkle",
  },
  calm: { eyes: "closed", nose: "none", mouth: "smile" },
  tired: { eyes: "closed", nose: "none", mouth: "flat", extra: "zzz" },
  worried: {
    eyes: "dots",
    nose: "none",
    mouth: "wavy",
    brows: "worried",
    extra: "sweat",
  },
  excited: { eyes: "sparkle", nose: "none", mouth: "laugh", cheeks: "blush" },
  sad: { eyes: "crying", nose: "none", mouth: "frown" },
  angry: {
    eyes: "angry",
    nose: "none",
    mouth: "spiky",
    brows: "angry",
    extra: "vein",
  },
  smug: { eyes: "wink", nose: "dot", mouth: "swoosh" },
  love: {
    eyes: "heart",
    nose: "none",
    mouth: "smile",
    cheeks: "blush",
    extra: "heart",
  },
  focused: {
    eyes: "dots",
    nose: "none",
    mouth: "flat",
    brows: "thick",
    extra: "glasses",
  },
  relaxed: { eyes: "arch", nose: "none", mouth: "arc" },
  surprised: { eyes: "round", nose: "circle", mouth: "open", brows: "up" },
  hopeful: { eyes: "dots", nose: "dot", mouth: "smile", extra: "sprout" },
  confused: { eyes: "swirl", nose: "none", mouth: "squiggle" },
  cozy: {
    eyes: "happy",
    nose: "none",
    mouth: "smile",
    cheeks: "ring",
    extra: "beanie",
  },
  shy: { eyes: "happy", nose: "none", mouth: "curl", cheeks: "blush" },
  grumpy: { eyes: "slash", nose: "none", mouth: "pout", brows: "flat" },
  giddy: { eyes: "bigdot", nose: "none", mouth: "teeth", cheeks: "freckles" },
} as const satisfies Record<string, FaceParts>;

export type Mood = keyof typeof MOODS;

export function face(
  mood: Mood,
  color: AvatarColor,
  shape: AvatarShape,
): AvatarConfig {
  return { color, shape, ...MOODS[mood] };
}
