// V137~V139 체크아웃 공유 이미지 (docs/acceptance.md, #369)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmotionBlob from "../components/EmotionBlob";
import { getArticleAvatar } from "./avatar";
import { otherNames, summaryRows } from "./checkout-end";
import {
  SUMMARY_IMAGE,
  type SummaryCtx,
  drawSummary,
  faceSource,
  summaryFonts,
  summaryTexts,
} from "./checkout-summary-image";
import { SEED_FEW, SEED_MANY, SEED_NAMES } from "../dev/checkout-end-seed";

const others = SEED_NAMES.filter((n) => n !== SEED_MANY.me.who);

/** 캔버스 대신 그린 것을 적어 두는 가짜 2D 문맥 */
function fakeContext() {
  const texts: { text: string; y: number; font: string }[] = [];
  const images: unknown[] = [];
  const ctx: SummaryCtx<unknown> = {
    font: "",
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    textBaseline: "alphabetic",
    textAlign: "left",
    measureText: (t) => ({ width: [...t].length * 30 }),
    fillText(text, _x, y) {
      texts.push({ text, y, font: ctx.font });
    },
    drawImage(img) {
      images.push(img);
    },
    fillRect() {},
    beginPath() {},
    arc() {},
    stroke() {},
    save() {},
    restore() {},
    setLineDash() {},
    moveTo() {},
    lineTo() {},
  };
  return { ctx, texts, images };
}

const draw = (rows = summaryRows(SEED_MANY.me), faces: unknown[] = []) => {
  const fake = fakeContext();
  drawSummary(fake.ctx, {
    who: SEED_MANY.me.who,
    rows,
    faces,
    color: () => "#000",
    family: '"Pretendard Variable", sans-serif',
  });
  return fake;
};

describe("V137 공유 이미지에 다른 멤버 이름이 없다", () => {
  it("다른 멤버 이름은 기록·겹친 사람에서 모으고 나는 뺀다", () => {
    const names = otherNames(SEED_MANY);
    expect(names).toEqual(expect.arrayContaining(others));
    expect(names).not.toContain(SEED_MANY.me.who);
  });

  it("한 줄·자주 쓴 말·주제에 다른 이름이 들어 있으면 그 항목을 뺀다", () => {
    const [other] = others;
    const me = {
      ...SEED_MANY.me,
      words: {
        list: [
          { word: "산책", count: 4 },
          { word: other!, count: 3 },
        ],
        sentences: [],
      },
      themes: [
        { title: `${other}와 여행`, months: [1], quote: null },
        { title: "식물", months: [2], quote: null },
      ],
      lines: [
        { month: 1, retroId: "1", text: "창가에 새 잎", source: "original" },
        {
          month: 2,
          retroId: "2",
          text: `${other}에게 책을 빌렸다`,
          source: "original",
        },
      ],
    } satisfies typeof SEED_MANY.me;
    const rows = summaryRows(me, otherNames(SEED_MANY));
    const texts = summaryTexts(me.who, rows).join("\n");
    for (const name of others) expect(texts).not.toContain(name);
    expect(texts).toContain("산책");
    expect(texts).toContain("식물");
    expect(texts).toContain("창가에 새 잎");
  });

  it("이미지에 그리는 글자는 요약 데이터에서만 나오고 다른 이름이 없다", () => {
    const rows = summaryRows(SEED_MANY.me, otherNames(SEED_MANY));
    const drawn = draw(rows)
      .texts.map((t) => t.text)
      .join("\n");
    for (const name of others) expect(drawn).not.toContain(name);
    expect(drawn).toContain(SEED_MANY.me.who);
  });
});

describe("V138 이미지 크기와 글꼴", () => {
  it("1080×1350(4:5)으로 고정이다", () => {
    expect(SUMMARY_IMAGE).toEqual({ width: 1080, height: 1350 });
  });

  it("많이 쓴 사람·적게 쓴 사람 모두 글자가 아래 여백 안에 든다", () => {
    for (const seed of [SEED_MANY, SEED_FEW]) {
      const { texts } = draw(summaryRows(seed.me));
      const last = Math.max(...texts.map((t) => t.y));
      expect(last).toBeLessThan(SUMMARY_IMAGE.height - 60);
    }
  });

  it("아주 긴 한 줄도 두 줄에서 자르고 이미지 밖으로 나가지 않는다", () => {
    const long = "아주 긴 문장이 이어진다 ".repeat(20);
    const rows = summaryRows({
      ...SEED_MANY.me,
      lines: [1, 2, 3].map((m) => ({
        month: m,
        retroId: String(m),
        text: long,
        source: "original" as const,
      })),
      themes: [{ title: long, months: [1], quote: null }],
    });
    const { texts } = draw(rows);
    expect(Math.max(...texts.map((t) => t.y))).toBeLessThan(
      SUMMARY_IMAGE.height - 60,
    );
    expect(texts.some((t) => t.text.endsWith("…"))).toBe(true);
  });

  it("숫자는 Jua, 글은 Pretendard로 그리고 그릴 글꼴을 미리 불러온다", () => {
    const { texts } = draw();
    expect(
      texts.find((t) => t.text === String(SEED_MANY.me.numbers.posts))?.font,
    ).toContain("Jua");
    expect(texts.find((t) => t.text === SEED_MANY.me.who)?.font).toContain(
      "Pretendard",
    );
    const fonts = summaryFonts(summaryRows(SEED_MANY.me), SEED_MANY.me.who);
    expect(fonts.some(([f]) => f.includes("Jua"))).toBe(true);
    expect(fonts.some(([f]) => f.includes("Pretendard Variable"))).toBe(true);
  });
});

describe("V139 얼굴은 같은 출처로 그려 캔버스가 오염되지 않는다", () => {
  const svg = renderToStaticMarkup(
    <EmotionBlob avatar={getArticleAvatar(null)} size={22} />,
  );
  const lookup = (name: string) =>
    name === "--color-emo-gray" ? "#aaa" : "#123";

  it("얼굴 SVG를 data: 주소로 바꾸고 CSS 변수는 실제 색으로 채운다", () => {
    const src = faceSource(svg, lookup);
    expect(src.startsWith("data:image/svg+xml")).toBe(true);
    const body = decodeURIComponent(src.slice(src.indexOf(",") + 1));
    expect(body).not.toContain("var(");
    expect(body).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(body.replaceAll("http://www.w3.org/", "")).not.toMatch(
      /https?:\/\//,
    );
  });

  it("11칸 중 글을 쓴 달만 얼굴을 그린다", () => {
    const rows = summaryRows(SEED_FEW.me);
    const faces = Array.from({ length: 11 }, (_, i) =>
      rows.months.includes(i + 1) ? { face: i + 1 } : null,
    );
    const { images } = draw(rows, faces);
    expect(images).toHaveLength(rows.months.length);
  });
});
