// scripts/og/checkout-2026.html을 1200×630 PNG로 렌더한다 (#316)
//   node scripts/og/render.mjs <달별 기분 JSON>   →  public/og/checkout-2026-v2.png
// 달별 기분 JSON은 1~11월 11칸, 칸마다 그달 글의 avatar(AvatarConfig | null) 배열이다. 멤버 id·이름 없이 얼굴만 담는다.
// 멤버 데이터라 저장소에 넣지 않는다 (local/ 아래에 둔다). 만드는 법은 docs/checkout-link-preview.md.
// 글꼴(Jua·Pretendard)을 CDN에서 받으므로 네트워크가 필요하다.
import { readFileSync } from "node:fs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

const root = new URL("../..", import.meta.url);
const input = process.argv[2];
if (!input) {
  console.error("사용법: node scripts/og/render.mjs <달별 기분 JSON>");
  process.exit(1);
}
const months = JSON.parse(readFileSync(input, "utf8"));
if (!Array.isArray(months) || months.length !== 11) {
  console.error("달별 기분 JSON은 11칸(1~11월) 배열이어야 한다");
  process.exit(1);
}

// 얼굴 마크업은 앱의 EmotionBlob 그대로 쓴다
const tmp = mkdtempSync(join(tmpdir(), "og-faces-"));
const bundle = join(tmp, "faces.cjs");
await build({
  entryPoints: [new URL("scripts/og/faces.ts", root).pathname],
  bundle: true,
  platform: "node",
  format: "cjs",
  jsx: "automatic",
  outfile: bundle,
  logLevel: "error",
});
const { renderGrid } = createRequire(import.meta.url)(bundle);
rmSync(tmp, { recursive: true });

// 색 토큰은 앱 CSS의 값을 그대로 가져온다
const tokens = readFileSync(new URL("src/index.css", root), "utf8")
  .split("\n")
  .filter((line) => /^\s*--color-[\w-]+:/.test(line))
  .join("\n");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.goto(
    pathToFileURL(new URL("scripts/og/checkout-2026.html", root).pathname).href,
    { waitUntil: "networkidle" },
  );
  await page.addStyleTag({ content: `:root{${tokens}}` });
  await page.evaluate(
    (html) => {
      document.getElementById("grid").innerHTML = html;
    },
    renderGrid(months, 66),
  );
  await page.evaluate(() => document.fonts.ready);
  const out = new URL("public/og/checkout-2026-v2.png", root).pathname;
  await page.screenshot({ path: out, type: "png" });
  console.log(`✓ ${out}`);
} finally {
  await browser.close();
}
