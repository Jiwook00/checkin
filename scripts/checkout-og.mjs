// `/checkout/2026` 링크 미리보기 (#316, V58)
//
// 카카오톡 같은 미리보기 수집기는 JS를 실행하지 않아서, 이 주소를 요청하면 og 태그가 든 HTML이 바로 나와야 한다.
// 빌드 결과의 index.html에 태그를 넣은 사본 `checkout-2026.html`을 만들고, vercel.json이 이 주소와 멤버 주소(`/checkout/2026/:memberId`)만 그 파일로 보낸다.
// 다른 주소 응답(index.html)에는 og 태그가 없다.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const SITE_URL = "https://monthly-checkin.vercel.app";

export const CHECKOUT_OG = {
  title: "2026년, 체크아웃할 시간",
  // 숫자를 바꾸면 이미지(public/og/checkout-2026-v2.png)도 같이 다시 만든다 (docs/checkout-link-preview.md)
  description: "8명 · 11번의 체크인 · 50편의 회고",
  path: "/checkout/2026",
  image: `${SITE_URL}/og/checkout-2026-v2.png`,
  width: 1200,
  height: 630,
};

export const CHECKOUT_HTML_FILE = "checkout-2026.html";

const escapeAttr = (text) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export function injectCheckoutOg(html, { title, description } = CHECKOUT_OG) {
  const og = CHECKOUT_OG;
  const meta = (attr, name, content) =>
    `<meta ${attr}="${name}" content="${escapeAttr(content)}" />`;
  const tags = [
    meta("property", "og:type", "website"),
    meta("property", "og:site_name", "Checkin"),
    meta("property", "og:title", title),
    meta("property", "og:description", description),
    meta("property", "og:url", `${SITE_URL}${og.path}`),
    meta("property", "og:image", og.image),
    meta("property", "og:image:width", String(og.width)),
    meta("property", "og:image:height", String(og.height)),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "description", description),
  ];
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
    .replace(
      /^([ \t]*)<\/head>/m,
      (_, indent) =>
        `${tags.map((tag) => `${indent}  ${tag}`).join("\n")}\n${indent}</head>`,
    );
}

/** 빌드 결과 폴더를 검사한다. 문제 목록을 돌려준다 (비어 있으면 통과) */
export function checkCheckoutOg(dist) {
  const problems = [];
  const read = (file) => {
    try {
      return readFileSync(join(dist, file), "utf8");
    } catch {
      return null;
    }
  };
  const index = read("index.html");
  if (index?.includes("og:")) {
    problems.push(
      "index.html에 og 태그가 있다 (다른 주소 응답은 그대로여야 한다)",
    );
  }
  const checkout = read(CHECKOUT_HTML_FILE);
  if (checkout === null) {
    problems.push(`${CHECKOUT_HTML_FILE}이 없다`);
  } else {
    for (const name of ["og:title", "og:description", "og:image", "og:url"]) {
      if (!checkout.includes(`property="${name}"`)) {
        problems.push(`${CHECKOUT_HTML_FILE}에 ${name} 태그가 없다`);
      }
    }
    if (!checkout.includes('<div id="root">')) {
      problems.push(`${CHECKOUT_HTML_FILE}이 앱을 띄우는 HTML이 아니다`);
    }
  }
  return problems;
}

/** Vite 플러그인: 빌드가 만든 index.html에서 checkout-2026.html을 만든다 */
export function checkoutOgPlugin() {
  return {
    name: "checkin-checkout-og",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const index = bundle["index.html"];
      if (!index || index.type !== "asset") {
        this.error("index.html을 찾지 못해 checkout-2026.html을 만들 수 없다");
      }
      this.emitFile({
        type: "asset",
        fileName: CHECKOUT_HTML_FILE,
        source: injectCheckoutOg(String(index.source)),
      });
    },
  };
}
