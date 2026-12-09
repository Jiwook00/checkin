// F33: src/에 옛 기본 토큰 클래스와 Tailwind 기본 팔레트 색이 남지 않게 한다.
// 색은 종이 토큰(`paper-*`, `month-*`, `emo-*`, `face-*`)과 의미 토큰(`error`·`warning`·`success`)만 쓴다.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const UTILITY =
  "(?:bg|text|border|ring|divide|outline|fill|stroke|from|via|to|shadow|decoration|accent|caret|placeholder)";
const OLD_TOKEN =
  "(?:canvas|surface-[a-z]+|ink|body|muted(?:-soft)?|hairline(?:-soft)?|primary(?:-[a-z]+)?|on-(?:primary|dark|dark-soft)|brand-accent|badge-[a-z]+)";
const PALETTE =
  "(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)";
const BOUNDARY_BEFORE = "(?<![A-Za-z0-9_-])";
const BOUNDARY_AFTER = "(?![A-Za-z0-9_-])";

const RULES = [
  {
    label: "옛 기본 토큰 클래스",
    pattern: new RegExp(
      `${BOUNDARY_BEFORE}${UTILITY}-${OLD_TOKEN}${BOUNDARY_AFTER}`,
      "g",
    ),
  },
  {
    label: "옛 기본 토큰 변수",
    pattern: new RegExp(`--color-${OLD_TOKEN}${BOUNDARY_AFTER}`, "g"),
  },
  {
    label: "Tailwind 기본 팔레트 색",
    pattern: new RegExp(
      `${BOUNDARY_BEFORE}${UTILITY}-(?:${PALETTE}-\\d{2,3}|white|black)${BOUNDARY_AFTER}`,
      "g",
    ),
  },
];

export function findViolations(text) {
  const found = [];
  text.split("\n").forEach((line, index) => {
    for (const { label, pattern } of RULES) {
      for (const match of line.matchAll(pattern)) {
        found.push({ line: index + 1, label, match: match[0] });
      }
    }
  });
  return found;
}

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (
      /\.(?:ts|tsx|css)$/.test(entry.name) &&
      !/\.test\./.test(entry.name)
    )
      yield path;
  }
}

export function checkDirectory(dir) {
  const found = [];
  for (const file of sourceFiles(dir)) {
    for (const violation of findViolations(readFileSync(file, "utf8"))) {
      found.push({ file: relative(process.cwd(), file), ...violation });
    }
  }
  return found;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const found = checkDirectory(process.argv[2] ?? "src");
  for (const { file, line, label, match } of found) {
    console.error(`${file}:${line}: ${label} \`${match}\``);
  }
  if (found.length > 0) {
    console.error(
      "\n종이 토큰(DESIGN.md)으로 바꾸세요. 새 토큰이 필요하면 src/index.css와 DESIGN.md에 먼저 추가합니다.",
    );
    process.exitCode = 1;
  }
}
