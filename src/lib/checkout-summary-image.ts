// 한 장 요약을 이미지로 만든다 (#332). 화면 캡처 라이브러리 없이 캔버스에 글자와 11칸만 그린다.
// 다른 사람 이름은 `SummaryRows`에 없으니 이미지에도 들어가지 않는다
import type { SummaryRows } from "./checkout-end";

const W = 1080;
const PAD = 72;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > max && line) {
      out.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

export function drawSummary(who: string, rows: SummaryRows): HTMLCanvasElement {
  const root = getComputedStyle(document.documentElement);
  const color = (name: string) => root.getPropertyValue(name).trim();
  const family = getComputedStyle(document.body).fontFamily;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  const ctx = canvas.getContext("2d")!;

  const blocks: [string, string[]][] = [
    [
      "숫자",
      [
        `${rows.numbers.posts}편 · ${rows.numbers.chars.toLocaleString("ko-KR")}자`,
        `${rows.numbers.meetings}번 모임 중 ${rows.numbers.monthsWritten}번`,
      ],
    ],
  ];
  if (rows.words) blocks.push(["자주 쓴 말", [rows.words]]);
  if (rows.themes) blocks.push(["주제", [rows.themes]]);
  blocks.push(["한 줄들", rows.lines.map((l) => `${l.month}월  ${l.text}`)]);
  if (rows.record) blocks.push(["나의 기록", [rows.record]]);

  // 높이는 글을 먼저 재서 정한다
  ctx.font = `600 34px ${family}`;
  const wrapped = blocks.map(([label, texts]) => ({
    label,
    lines: texts.flatMap((t) => wrap(ctx, t, W - PAD * 2)),
  }));
  const height =
    PAD * 2 +
    150 +
    120 +
    wrapped.reduce((h, b) => h + 56 + b.lines.length * 48 + 28, 0);
  canvas.height = height;

  ctx.fillStyle = color("--color-paper-card");
  ctx.fillRect(0, 0, W, height);
  ctx.fillStyle = color("--color-paper-ink");
  ctx.textBaseline = "top";
  ctx.font = `800 52px ${family}`;
  ctx.fillText("2026 체크아웃", PAD, PAD);
  ctx.font = `600 34px ${family}`;
  ctx.fillText(who, PAD, PAD + 76);

  let y = PAD + 150;
  // 글을 쓴 달이 11칸
  const size = (W - PAD * 2 - 10 * 10) / 11;
  for (let m = 1; m <= 11; m++) {
    const x = PAD + (m - 1) * (size + 10);
    ctx.strokeStyle = color(`--color-month-${m}`);
    ctx.lineWidth = 3;
    ctx.fillStyle = rows.months.includes(m)
      ? color(`--color-month-${m}`)
      : "transparent";
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 10);
    ctx.fill();
    ctx.stroke();
  }
  y += size + 48;

  for (const b of wrapped) {
    ctx.fillStyle = color("--color-paper-soft");
    ctx.font = `700 28px ${family}`;
    ctx.fillText(b.label, PAD, y);
    y += 44;
    ctx.fillStyle = color("--color-paper-ink");
    ctx.font = `600 34px ${family}`;
    for (const line of b.lines) {
      ctx.fillText(line, PAD, y);
      y += 48;
    }
    y += 40;
  }
  return canvas;
}

/** 이미지를 만들어 공유 시트(되면)나 내려받기로 넘긴다. 실패하면 false */
export async function saveSummaryImage(who: string, rows: SummaryRows) {
  const canvas = drawSummary(who, rows);
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/png"),
  );
  if (!blob) return false;
  const file = new File([blob], "checkout-2026.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return true;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
