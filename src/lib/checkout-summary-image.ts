// 한 장 요약을 공유 이미지로 만든다 (#332, #369). 화면 캡처 라이브러리 없이 캔버스에 직접 그린다.
// 다른 사람 이름은 `summaryRows(me, otherNames(...))`에서 빠지니 이미지에도 들어가지 않는다.
// 얼굴은 화면의 SVG를 data: 주소로 바꿔 그려서 다른 출처 이미지가 없다(캔버스가 오염되지 않는다).
import type { SummaryRows } from "./checkout-end";

/** 인스타·카카오톡에 맞는 4:5 */
export const SUMMARY_IMAGE = { width: 1080, height: 1350 } as const;

const W = SUMMARY_IMAGE.width;
const H = SUMMARY_IMAGE.height;
const PAD = 80;
const INNER = W - PAD * 2;
const TITLE = "2026 체크아웃";
const LABELS = ["숫자", "자주 쓴 말", "주제", "한 줄들", "나의 기록"];

const FONT = {
  title: (f: string) => `800 56px ${f}`,
  who: (f: string) => `600 34px ${f}`,
  label: (f: string) => `700 28px ${f}`,
  body: (f: string) => `600 38px ${f}`,
  unit: (f: string) => `700 44px ${f}`,
  soft: (f: string) => `600 32px ${f}`,
  digit: (f: string) => `104px Jua, ${f}`,
  month: (f: string) => `40px Jua, ${f}`,
};

/** 그리기에 쓰는 2D 문맥의 일부. 테스트는 가짜로 그린 것을 적는다 */
export interface SummaryCtx<F = CanvasImageSource> {
  font: string;
  fillStyle: CanvasRenderingContext2D["fillStyle"];
  strokeStyle: CanvasRenderingContext2D["strokeStyle"];
  lineWidth: number;
  textBaseline: CanvasTextBaseline;
  textAlign: CanvasTextAlign;
  measureText(text: string): { width: number };
  fillText(text: string, x: number, y: number): void;
  drawImage(image: F, x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  arc(x: number, y: number, r: number, start: number, end: number): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
  setLineDash(segments: number[]): void;
  save(): void;
  restore(): void;
}

export type SummaryImageInput<F = CanvasImageSource> = {
  who: string;
  rows: SummaryRows;
  /** 1~11월 얼굴. 글이 없는 달은 null */
  faces: (F | null)[];
  /** CSS 변수 이름 → 색 */
  color: (name: string) => string;
  /** 본문 글꼴 목록(Pretendard) */
  family: string;
};

const numberText = (rows: SummaryRows) => ({
  posts: String(rows.numbers.posts),
  chars: rows.numbers.chars.toLocaleString("ko-KR"),
  meetings: `${rows.numbers.meetings}번 모임 중 ${rows.numbers.monthsWritten}번`,
});

/** 이미지에 들어가는 글을 모두 늘어놓는다. 다른 이름 검사와 글꼴 불러오기에 쓴다 */
export function summaryTexts(who: string, rows: SummaryRows): string[] {
  const n = numberText(rows);
  return [
    TITLE,
    who,
    n.posts,
    n.chars,
    n.meetings,
    ...[rows.words, rows.themes, rows.record].filter(
      (t): t is string => t !== null,
    ),
    ...rows.lines.map((l) => l.text),
  ];
}

/** 그리기 전에 불러올 글꼴과 그 글꼴로 쓸 글자 ([font, text]). Pretendard는 글자 범위마다 나눠 받는다 */
export function summaryFonts(
  rows: SummaryRows,
  who: string,
  family = '"Pretendard Variable"',
): [string, string][] {
  const all = [...summaryTexts(who, rows), ...LABELS, "편자·…"].join("");
  return [
    [FONT.title(family), TITLE],
    [FONT.body(family), all],
    [FONT.label(family), LABELS.join("")],
    [FONT.unit(family), "편자"],
    [FONT.digit(family), "0123456789,"],
  ];
}

/** 글자 단위로 줄을 나누고 `max`줄을 넘으면 마지막 줄 끝을 "…"로 자른다 */
function wrap(
  ctx: Pick<SummaryCtx, "measureText">,
  text: string,
  width: number,
  max: number,
) {
  const out: string[] = [];
  let line = "";
  for (const ch of text.trim()) {
    if (ctx.measureText(line + ch).width > width && line) {
      out.push(line);
      line = ch.trim();
    } else line += ch;
  }
  if (line) out.push(line);
  if (out.length <= max) return out;
  let last = out[max - 1]!;
  while (last && ctx.measureText(last + "…").width > width)
    last = last.slice(0, -1);
  return [...out.slice(0, max - 1), last.trimEnd() + "…"];
}

/**
 * 요약 한 장을 그린다. `dry`면 글자 위치만 재고 아무것도 그리지 않는다.
 * 끝난 y를 돌려준다
 */
function paint<F>(
  ctx: SummaryCtx<F>,
  input: SummaryImageInput<F>,
  maxLines: number,
  dry: boolean,
) {
  const { who, rows, faces, color, family } = input;
  const ink = color("--color-paper-ink");
  const soft = color("--color-paper-soft");
  const line = color("--color-paper-line");
  const text = (t: string, x: number, y: number, font: string, fill = ink) => {
    ctx.font = font;
    if (dry) return ctx.measureText(t).width;
    ctx.fillStyle = fill;
    ctx.fillText(t, x, y);
    return ctx.measureText(t).width;
  };
  const rule = (y: number) => {
    if (dry) return;
    ctx.save();
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(W - PAD, y);
    ctx.stroke();
    ctx.restore();
  };

  ctx.textBaseline = "top";
  if (!dry) {
    ctx.fillStyle = color("--color-paper-card");
    ctx.fillRect(0, 0, W, H);
  }
  text(TITLE, PAD, PAD, FONT.title(family));
  ctx.textAlign = "right";
  text(who, W - PAD, PAD + 16, FONT.who(family), soft);
  ctx.textAlign = "left";

  // 숫자: 그대로의 수와 11칸
  let y = PAD + 104;
  rule(y);
  y += 28;
  text("숫자", PAD, y, FONT.label(family), soft);
  y += 48;
  const n = numberText(rows);
  let x = PAD;
  x += text(n.posts, x, y, FONT.digit(family));
  x += text("편", x + 6, y + 50, FONT.unit(family)) + 40;
  x += text(n.chars, x, y, FONT.digit(family));
  text("자", x + 6, y + 50, FONT.unit(family));
  y += 116;
  text(n.meetings, PAD, y, FONT.soft(family), soft);
  y += 60;
  const gap = 12;
  const size = (INNER - gap * 10) / 11;
  for (let m = 1; m <= 11; m++) {
    const cx = PAD + (m - 1) * (size + gap);
    const face = faces[m - 1];
    if (dry) continue;
    if (face && rows.months.includes(m)) {
      ctx.drawImage(face, cx, y, size, size);
    } else {
      ctx.save();
      ctx.strokeStyle = rows.months.includes(m)
        ? color(`--color-month-${m}`)
        : line;
      ctx.lineWidth = 3;
      if (!rows.months.includes(m)) ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(cx + size / 2, y + size / 2, size / 2 - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  y += size + 40;

  // 글 칸들: 위 점선, 이름표, 본문
  const block = (label: string, body: () => void) => {
    rule(y);
    y += 28;
    text(label, PAD, y, FONT.label(family), soft);
    y += 48;
    body();
    y += 22;
  };
  const para = (t: string, left = PAD) => {
    ctx.font = FONT.body(family);
    for (const l of wrap(ctx, t, W - PAD - left, maxLines)) {
      text(l, left, y, FONT.body(family));
      y += 52;
    }
  };
  if (rows.words) block("자주 쓴 말", () => para(rows.words!));
  if (rows.themes) block("주제", () => para(rows.themes!));
  if (rows.lines.length)
    block("한 줄들", () => {
      for (const l of rows.lines) {
        text(
          String(l.month),
          PAD,
          y - 2,
          FONT.month(family),
          color(`--color-month-${l.month}`),
        );
        para(l.text, PAD + 72);
        y += 6;
      }
    });
  if (rows.record) block("나의 기록", () => para(rows.record!));
  return y;
}

/** 1080×1350 한 장. 글이 길면 칸마다 한 줄로 줄인다 */
export function drawSummary<F>(
  ctx: SummaryCtx<F>,
  input: SummaryImageInput<F>,
) {
  const fits = paint(ctx, input, 2, true) <= H - PAD;
  paint(ctx, input, fits ? 2 : 1, false);
}

/**
 * 화면의 얼굴 SVG를 이미지 주소로 바꾼다. CSS 변수는 실제 색으로 채우고 크게 다시 그린다.
 * data: 주소라 같은 출처로 그려진다
 */
export function faceSource(svg: string, lookup: (name: string) => string) {
  const out = svg
    .replace(
      /var\((--[\w-]+)(?:,\s*([^)]+))?\)/g,
      (_, name: string, fallback?: string) =>
        lookup(name).trim() || fallback?.trim() || "currentColor",
    )
    .replace(/^<svg([^>]*?)\swidth="[^"]*"/, "<svg$1")
    .replace(/^<svg([^>]*?)\sheight="[^"]*"/, "<svg$1")
    .replace(/^<svg/, '<svg width="160" height="160"');
  const withNs = out.includes('xmlns="http://www.w3.org/2000/svg"')
    ? out
    : out.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/**
 * 글꼴을 불러온 뒤 그려서 PNG data: 주소를 돌려준다. 실패하면 null.
 * `faceSvgs`는 1~11월 얼굴의 SVG 마크업(화면에서 읽은 것), 없는 달은 null
 */
export async function makeSummaryImage(
  who: string,
  rows: SummaryRows,
  faceSvgs: (string | null)[],
): Promise<string | null> {
  const root = getComputedStyle(document.documentElement);
  const lookup = (name: string) => root.getPropertyValue(name).trim();
  const family = getComputedStyle(document.body).fontFamily;
  try {
    await Promise.all(
      summaryFonts(rows, who).map(([font, text]) =>
        document.fonts.load(font, text),
      ),
    );
  } catch {
    // 글꼴을 못 받아도 기본 글꼴로 그린다
  }
  const faces = await Promise.all(
    faceSvgs.map((svg) => (svg ? loadImage(faceSource(svg, lookup)) : null)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  drawSummary(ctx, { who, rows, faces, color: lookup, family });
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}
