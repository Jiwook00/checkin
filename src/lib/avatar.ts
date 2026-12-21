import type {
  AvatarBrows,
  AvatarCheeks,
  AvatarColor,
  AvatarConfig,
  AvatarExtra,
  AvatarEyes,
  AvatarMouth,
  AvatarNose,
  AvatarShape,
} from "../types/index.ts";

// 고를 수 있는 파츠와 이름. 적힌 순서가 고르기 화면의 순서다.
export const AVATAR_LABELS = {
  color: {
    yellow: "노랑",
    orange: "주황",
    green: "초록",
    teal: "민트",
    blue: "파랑",
    navy: "남색",
    purple: "보라",
    pink: "분홍",
    red: "빨강",
    gray: "회색",
    coffee: "커피",
    lime: "라임",
    cream: "크림",
  } satisfies Record<AvatarColor, string>,
  shape: {
    round: "동글",
    blob1: "울퉁1",
    blob2: "울퉁2",
    blob3: "울퉁3",
    square: "말랑네모",
    drop: "물방울",
    bean: "콩",
    cloud: "구름",
  } satisfies Record<AvatarShape, string>,
  eyes: {
    dots: "동그란",
    happy: "초승달",
    wink: "윙크",
    sad: "슬픈",
    crying: "눈물",
    angry: "화난",
    sparkle: "반짝",
    cross: "X눈",
    heart: "속눈썹",
    round: "왕눈",
    closed: "단정",
    stripe: "띠",
    bigdot: "통통",
    slash: "빗금",
    swirl: "방울",
    arch: "아치",
  } satisfies Record<AvatarEyes, string>,
  brows: {
    none: "없음",
    flat: "일자",
    up: "놀람",
    angry: "부릅",
    worried: "걱정",
    thick: "짙은",
    dot: "콩",
  } satisfies Record<AvatarBrows, string>,
  nose: {
    none: "없음",
    dot: "점",
    dots: "두점",
    circle: "동그라미",
    hook: "훅",
  } satisfies Record<AvatarNose, string>,
  mouth: {
    smile: "미소",
    grin: "활짝",
    flat: "일자",
    frown: "찡그림",
    wavy: "물결",
    teeth: "이빨",
    open: "동그란",
    fang: "송곳니",
    squiggle: "지그재그",
    bigteeth: "크게",
    onetooth: "이빨2",
    spiky: "뾰족",
    egg: "타원",
    swoosh: "씩",
    arc: "호",
    ring: "링",
    ahh: "아",
    laugh: "폭소",
    pout: "포",
    curl: "컬",
  } satisfies Record<AvatarMouth, string>,
  cheeks: {
    none: "없음",
    blush: "발그레",
    lines: "빗금",
    freckles: "주근깨",
    ring: "동글볼",
  } satisfies Record<AvatarCheeks, string>,
  extra: {
    none: "없음",
    sprout: "새싹",
    tuft: "머리카락",
    flower: "꽃",
    beanie: "비니",
    glasses: "안경",
    bandage: "반창고",
    sweat: "땀",
    vein: "빠직",
    sparkle: "반짝",
    zzz: "졸림",
    heart: "하트",
  } satisfies Record<AvatarExtra, string>,
};

export const DEFAULT_AVATAR: AvatarConfig = {
  color: "yellow",
  shape: "blob1",
  eyes: "dots",
  nose: "none",
  mouth: "smile",
};

// 감정 얼굴을 아직 고르지 않은 글은 회색 얼굴로 보여 준다.
export function getArticleAvatar(avatar: AvatarConfig | null): AvatarConfig {
  return avatar ?? { ...DEFAULT_AVATAR, color: "gray" };
}

function pick<T extends string>(labels: Record<T, string>): T {
  const keys = Object.keys(labels).filter((k): k is T => k in labels);
  const key = keys[Math.floor(Math.random() * keys.length)];
  if (key === undefined) throw new Error("빈 선택지");
  return key;
}

// 코와 꾸미기는 절반쯤 "없음"이 나와야 얼굴이 과해지지 않는다
function sparse<T extends string>(labels: Record<T, string>): T | "none" {
  return Math.random() < 0.5 ? "none" : pick(labels);
}

export function randomAvatar(): AvatarConfig {
  const { color, shape, eyes, brows, nose, mouth, cheeks, extra } =
    AVATAR_LABELS;
  return {
    color: pick(color),
    shape: pick(shape),
    eyes: pick(eyes),
    brows: sparse(brows),
    nose: sparse(nose),
    mouth: pick(mouth),
    cheeks: sparse(cheeks),
    extra: sparse(extra),
  };
}
