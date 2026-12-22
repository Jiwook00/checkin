// V58 체크아웃 링크 미리보기 (docs/acceptance.md, #316)
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  CHECKOUT_OG,
  checkCheckoutOg,
  injectCheckoutOg,
} from "../../scripts/checkout-og.mjs";
import vercel from "../../vercel.json";

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Checkin — 월간 회고 모임</title>
  </head>
  <body><div id="root"></div></body>
</html>`;

describe("미리보기 이미지", () => {
  it("V58 이미지는 카카오 캐시를 피하려 바꾼 이름(-v2)이고 public에 있는 1200×630 PNG다", () => {
    expect(CHECKOUT_OG.image).toBe(
      "https://monthly-checkin.vercel.app/og/checkout-2026-v2.png",
    );
    const file = readFileSync(join("public", "og", "checkout-2026-v2.png"));
    expect(file.subarray(1, 4).toString()).toBe("PNG");
    expect(file.readUInt32BE(16)).toBe(1200);
    expect(file.readUInt32BE(20)).toBe(630);
  });
});

describe("미리보기 HTML", () => {
  it("V58 제목·설명·이미지(1200×630 절대 주소)·주소가 든 og 태그를 head에 넣는다", () => {
    const out = injectCheckoutOg(html);
    expect(out).toContain(
      '<meta property="og:title" content="2026년, 체크아웃할 시간" />',
    );
    expect(out).toContain(
      '<meta property="og:description" content="8명 · 11번의 체크인 · 50편의 회고" />',
    );
    expect(out).toContain(
      `<meta property="og:image" content="${CHECKOUT_OG.image}" />`,
    );
    expect(CHECKOUT_OG.image).toMatch(/^https:\/\/.+\/.+\.png$/);
    expect(out).toContain('<meta property="og:image:width" content="1200" />');
    expect(out).toContain('<meta property="og:image:height" content="630" />');
    expect(out).toContain(
      '<meta property="og:url" content="https://monthly-checkin.vercel.app/checkout/2026" />',
    );
    expect(out.indexOf("og:title")).toBeLessThan(out.indexOf("</head>"));
    expect(out).toContain("<title>2026년, 체크아웃할 시간</title>");
    expect(out).toContain('<div id="root"></div>');
  });

  it("V58 설명의 따옴표·꺾쇠는 속성 안에서 안전하게 바꾼다", () => {
    const out = injectCheckoutOg(html, {
      title: 'A "B" <C>',
      description: "x & y",
    });
    expect(out).toContain('content="A &quot;B&quot; &lt;C&gt;"');
    expect(out).toContain('content="x &amp; y"');
  });
});

describe("빌드 결과 검사", () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });
  function dist(files: Record<string, string>) {
    dir = mkdtempSync(join(tmpdir(), "checkin-og-"));
    mkdirSync(join(dir, "og"), { recursive: true });
    for (const [name, text] of Object.entries(files))
      writeFileSync(join(dir, name), text);
    return dir;
  }

  it("V58 checkout-2026.html에는 og 태그가 있고 index.html에는 없어야 통과한다", () => {
    const ok = dist({
      "index.html": html,
      "checkout-2026.html": injectCheckoutOg(html),
    });
    expect(checkCheckoutOg(ok)).toEqual([]);
  });

  it("V58 다른 주소 응답(index.html)에 og 태그가 새면 실패한다", () => {
    const leaked = dist({
      "index.html": injectCheckoutOg(html),
      "checkout-2026.html": injectCheckoutOg(html),
    });
    expect(checkCheckoutOg(leaked).join("\n")).toContain("index.html");
  });

  it("V58 checkout-2026.html이 없으면 실패한다", () => {
    const missing = dist({ "index.html": html });
    expect(checkCheckoutOg(missing).join("\n")).toContain("checkout-2026.html");
  });
});

describe("vercel.json", () => {
  it("V58 /checkout/2026과 멤버 주소만 checkout-2026.html로 먼저 보내고 나머지는 index.html로 보낸다", () => {
    const { rewrites } = vercel;
    expect(rewrites.slice(0, 2)).toEqual([
      { source: "/checkout/2026", destination: "/checkout-2026.html" },
      {
        source: "/checkout/2026/:memberId",
        destination: "/checkout-2026.html",
      },
    ]);
    expect(rewrites.at(-1)).toEqual({
      source: "/(.*)",
      destination: "/index.html",
    });
    expect(rewrites).toHaveLength(3);
  });
});
