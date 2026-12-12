// P11: 첫 화면(기록 달 보기)에 받는 JS는 gzip 200KB 이하이고, 글쓰기(Tiptap)·읽기(react-markdown) 코드는 들어 있지 않다.
// 첫 화면 JS = index.html이 바로 부르는 `<script src>`와 `<link rel="modulepreload">` 조각들.
// 화면별로 `import()`로 나눈 조각(`React.lazy`)은 세지 않는다 (#280).
// 사용: node scripts/check-bundle-size.mjs [빌드 결과 폴더]. 폴더를 안 주면 임시 폴더에 빌드한다.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { checkCheckoutOg } from "./checkout-og.mjs";

export const MAX_FIRST_JS_GZIP_KB = 200;
// 첫 화면에 있으면 안 되는 코드. 번들 안의 흔적으로 찾는다
const FORBIDDEN = [
  { label: "Tiptap(글쓰기)", pattern: /tiptap|prosemirror/i },
  {
    label: "react-markdown(글 읽기)",
    pattern: /micromark|mdast-util|hast-util/,
  },
];

export function firstScreenScripts(html) {
  const found = new Set();
  const tag = /<(script|link)\b[^>]*>/gi;
  for (const [element, name] of html.matchAll(tag)) {
    const isScript = name.toLowerCase() === "script";
    const isPreload = /rel=["']modulepreload["']/i.test(element);
    if (!isScript && !isPreload) continue;
    const src = element.match(/(?:src|href)=["']([^"']+)["']/i)?.[1];
    if (src?.endsWith(".js")) found.add(src.replace(/^\//, ""));
  }
  return [...found];
}

export function checkBundle(dist) {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const files = firstScreenScripts(html);
  const problems = [];
  let gzipBytes = 0;
  for (const file of files) {
    const code = readFileSync(join(dist, file));
    gzipBytes += gzipSync(code).length;
    const text = code.toString("utf8");
    for (const { label, pattern } of FORBIDDEN) {
      if (pattern.test(text))
        problems.push(`${file}에 ${label} 코드가 들어 있다`);
    }
  }
  const kb = gzipBytes / 1024;
  if (kb > MAX_FIRST_JS_GZIP_KB)
    problems.push(
      `첫 화면 JS가 gzip ${kb.toFixed(0)}KB다 (한도 ${MAX_FIRST_JS_GZIP_KB}KB)`,
    );
  return { files, kb, problems };
}

async function main() {
  let dist = process.argv[2];
  let temp;
  if (!dist) {
    const { build } = await import("vite");
    temp = mkdtempSync(join(tmpdir(), "checkin-bundle-"));
    dist = temp;
    await build({
      logLevel: "silent",
      build: { outDir: dist, emptyOutDir: true, reportCompressedSize: false },
      define: { __APP_VERSION__: JSON.stringify("check") },
    });
  }
  try {
    const { files, kb, problems } = checkBundle(dist);
    console.log(`첫 화면 JS ${files.length}개, gzip ${kb.toFixed(0)}KB`);
    // 같은 빌드로 링크 미리보기 HTML도 본다 (V58)
    problems.push(...checkCheckoutOg(dist));
    if (problems.length > 0) {
      for (const problem of problems) console.error(`✗ ${problem}`);
      process.exit(1);
    }
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
