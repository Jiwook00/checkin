import type { AvatarEyes, AvatarMouth, AvatarNose } from "../../types";

// 시안 전용 — 확정 전까지 실제 타입(AvatarConfig)은 건드리지 않는다.
// 새 값에는 isNew를 달아 시안에서 표시한다.

export type Opt<T extends string> = { value: T; label: string; isNew?: true };

export type FaceColor =
  | "yellow"
  | "orange"
  | "green"
  | "teal"
  | "blue"
  | "navy"
  | "purple"
  | "pink"
  | "red"
  | "gray"
  | "coffee"
  | "lime"
  | "cream";

export type FaceShape =
  | "round"
  | "blob1"
  | "blob2"
  | "blob3"
  | "square"
  | "drop"
  | "bean"
  | "cloud";

export type FaceBrows =
  | "none"
  | "flat"
  | "up"
  | "angry"
  | "worried"
  | "thick"
  | "dot";

export type FaceCheeks = "none" | "blush" | "lines" | "freckles" | "ring";

export type FaceExtra =
  | "none"
  | "sprout"
  | "tuft"
  | "flower"
  | "beanie"
  | "glasses"
  | "bandage"
  | "sweat"
  | "vein"
  | "sparkle"
  | "zzz"
  | "heart";

export interface Face {
  color: FaceColor;
  shape: FaceShape;
  eyes: AvatarEyes;
  nose: AvatarNose;
  mouth: AvatarMouth;
  brows: FaceBrows;
  cheeks: FaceCheeks;
  extra: FaceExtra;
}

// 새 색은 시안에서만 hex로 둔다. 확정하면 index.css의 --color-emo-* 토큰으로 옮긴다.
export const COLOR_FILL: Record<FaceColor, string> = {
  yellow: "var(--color-emo-yellow)",
  orange: "var(--color-emo-orange)",
  green: "var(--color-emo-green)",
  teal: "var(--color-emo-teal)",
  blue: "var(--color-emo-blue)",
  navy: "var(--color-emo-navy)",
  purple: "var(--color-emo-purple)",
  pink: "var(--color-emo-pink)",
  red: "var(--color-emo-red)",
  gray: "var(--color-emo-gray)",
  coffee: "#a47551",
  lime: "#c9dc6f",
  cream: "#f2e4c6",
};

export const DARK_FACE_COLORS = new Set<FaceColor>(["navy", "coffee"]);

export const COLORS: Opt<FaceColor>[] = [
  { value: "yellow", label: "노랑" },
  { value: "orange", label: "주황" },
  { value: "green", label: "초록" },
  { value: "teal", label: "민트" },
  { value: "blue", label: "파랑" },
  { value: "navy", label: "남색" },
  { value: "purple", label: "보라" },
  { value: "pink", label: "분홍" },
  { value: "red", label: "빨강" },
  { value: "gray", label: "회색" },
  { value: "coffee", label: "커피", isNew: true },
  { value: "lime", label: "라임", isNew: true },
  { value: "cream", label: "크림", isNew: true },
];

export const SHAPE_PATH: Record<FaceShape, string> = {
  round:
    "M26 4 C38 4 48 14 48 26 C48 38 38 48 26 48 C14 48 4 38 4 26 C4 14 14 4 26 4Z",
  blob1:
    "M26 4 C36 3 47 10 48 22 C49 34 42 47 28 48 C14 49 4 40 4 27 C4 14 16 5 26 4Z",
  blob2:
    "M25 4 C36 2 49 11 48 24 C47 37 38 50 24 48 C10 46 3 36 4 23 C5 10 14 6 25 4Z",
  blob3:
    "M28 4 C40 5 49 15 47 28 C45 41 34 50 21 47 C8 44 3 33 5 20 C7 7 16 3 28 4Z",
  // 말랑한 네모
  square:
    "M16 5 C22 4 30 4 36 5 C44 6 47 9 47.5 17 C48 23 48 30 47.5 36 C47 44 43 47.5 35 48 C29 48.5 23 48.5 17 48 C9 47.5 5 44 4.5 36 C4 30 4 23 4.5 17 C5 9 8 5.5 16 5Z",
  // 물방울 — 위가 뾰족
  drop: "M26 3 C30 10 46 20 47 32 C48 42 38 49 26 49 C14 49 4 42 5 32 C6 20 22 10 26 3Z",
  // 옆으로 넓적한 콩
  bean: "M26 8 C40 7 50 16 49 29 C48 41 38 47 26 47 C14 47 4 41 3 29 C2 16 12 9 26 8Z",
  // 뭉게구름
  cloud:
    "M15 14 C15 7 23 3 29 7 C34 2 44 5 44 13 C50 16 51 25 47 30 C50 37 45 46 37 45 C33 50 24 50 20 46 C12 49 4 43 6 35 C1 31 2 22 8 19 C9 16 11 14 15 14Z",
};

export const SHAPES: Opt<FaceShape>[] = [
  { value: "round", label: "동글" },
  { value: "blob1", label: "울퉁1" },
  { value: "blob2", label: "울퉁2" },
  { value: "blob3", label: "울퉁3" },
  { value: "square", label: "말랑네모", isNew: true },
  { value: "drop", label: "물방울", isNew: true },
  { value: "bean", label: "콩", isNew: true },
  { value: "cloud", label: "구름", isNew: true },
];

export const EYES: Opt<AvatarEyes>[] = [
  { value: "dots", label: "동그란" },
  { value: "happy", label: "초승달" },
  { value: "wink", label: "윙크" },
  { value: "sad", label: "슬픈" },
  { value: "crying", label: "눈물" },
  { value: "angry", label: "화난" },
  { value: "sparkle", label: "반짝" },
  { value: "cross", label: "X눈" },
  { value: "heart", label: "속눈썹" },
  { value: "round", label: "왕눈" },
  { value: "closed", label: "단정" },
  { value: "stripe", label: "띠" },
  { value: "bigdot", label: "통통" },
  { value: "slash", label: "빗금" },
  { value: "swirl", label: "방울" },
  { value: "arch", label: "아치" },
];

export const NOSES: Opt<AvatarNose>[] = [
  { value: "none", label: "없음" },
  { value: "dot", label: "점" },
  { value: "dots", label: "두점" },
  { value: "circle", label: "동그라미" },
  { value: "hook", label: "훅" },
];

export const MOUTHS: Opt<AvatarMouth>[] = [
  { value: "smile", label: "미소" },
  { value: "grin", label: "활짝" },
  { value: "flat", label: "일자" },
  { value: "frown", label: "찡그림" },
  { value: "wavy", label: "물결" },
  { value: "teeth", label: "이빨" },
  { value: "open", label: "동그란" },
  { value: "fang", label: "송곳니" },
  { value: "squiggle", label: "지그재그" },
  { value: "bigteeth", label: "크게" },
  { value: "onetooth", label: "이빨2" },
  { value: "spiky", label: "뾰족" },
  { value: "egg", label: "타원" },
  { value: "swoosh", label: "씩" },
  { value: "arc", label: "호" },
  { value: "ring", label: "링" },
  { value: "ahh", label: "아" },
  { value: "laugh", label: "폭소" },
  { value: "pout", label: "포" },
  { value: "curl", label: "컬" },
];

export const BROWS: Opt<FaceBrows>[] = [
  { value: "none", label: "없음" },
  { value: "flat", label: "일자", isNew: true },
  { value: "up", label: "놀람", isNew: true },
  { value: "angry", label: "부릅", isNew: true },
  { value: "worried", label: "걱정", isNew: true },
  { value: "thick", label: "짙은", isNew: true },
  { value: "dot", label: "콩", isNew: true },
];

export const CHEEKS: Opt<FaceCheeks>[] = [
  { value: "none", label: "없음" },
  { value: "blush", label: "발그레", isNew: true },
  { value: "lines", label: "빗금", isNew: true },
  { value: "freckles", label: "주근깨", isNew: true },
  { value: "ring", label: "동글볼", isNew: true },
];

export const EXTRAS: Opt<FaceExtra>[] = [
  { value: "none", label: "없음" },
  { value: "sprout", label: "새싹", isNew: true },
  { value: "tuft", label: "머리카락", isNew: true },
  { value: "flower", label: "꽃", isNew: true },
  { value: "beanie", label: "비니", isNew: true },
  { value: "glasses", label: "안경", isNew: true },
  { value: "bandage", label: "반창고", isNew: true },
  { value: "sweat", label: "땀", isNew: true },
  { value: "vein", label: "빠직", isNew: true },
  { value: "sparkle", label: "반짝", isNew: true },
  { value: "zzz", label: "졸림", isNew: true },
  { value: "heart", label: "하트", isNew: true },
];

export const BASE_FACE: Face = {
  color: "yellow",
  shape: "blob1",
  eyes: "dots",
  nose: "none",
  mouth: "smile",
  brows: "none",
  cheeks: "none",
  extra: "none",
};

function pick<T extends string>(opts: Opt<T>[]): T {
  const o = opts[Math.floor(Math.random() * opts.length)] ?? opts[0];
  if (!o) throw new Error("빈 선택지");
  return o.value;
}

// 꾸미기 축은 "없음"이 자주 나와야 얼굴이 과해지지 않는다
function pickSparse<T extends string>(opts: Opt<T>[], noneRate: number): T {
  return Math.random() < noneRate
    ? pick(opts.slice(0, 1))
    : pick(opts.slice(1));
}

export function randomFace(): Face {
  return {
    color: pick(COLORS),
    shape: pick(SHAPES),
    eyes: pick(EYES),
    nose: pickSparse(NOSES, 0.5),
    mouth: pick(MOUTHS),
    brows: pickSparse(BROWS, 0.45),
    cheeks: pickSparse(CHEEKS, 0.5),
    extra: pickSparse(EXTRAS, 0.45),
  };
}

export function countCombos(withNew: boolean): number {
  const n = <T extends string>(o: Opt<T>[]) =>
    withNew ? o.length : o.filter((x) => !x.isNew).length;
  return (
    n(COLORS) *
    n(SHAPES) *
    n(EYES) *
    n(NOSES) *
    n(MOUTHS) *
    n(BROWS) *
    n(CHEEKS) *
    n(EXTRAS)
  );
}
