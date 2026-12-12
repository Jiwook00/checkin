// scripts/og/checkout-2026.html을 1200×630 PNG로 렌더한다 (#316)
//   node scripts/og/render.mjs   →  public/og/checkout-2026.png
// 글꼴(Noto Sans KR·Jua)을 구글 폰트에서 받으므로 네트워크가 필요하다.
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = new URL("../..", import.meta.url);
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
  await page.evaluate(() => document.fonts.ready);
  const out = new URL("public/og/checkout-2026.png", root).pathname;
  await page.screenshot({ path: out, type: "png" });
  console.log(`✓ ${out}`);
} finally {
  await browser.close();
}
