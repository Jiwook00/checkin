import { execFileSync, spawnSync } from "node:child_process";
import { basename } from "node:path";

const staged = process.argv[2] === "--staged";
const options = { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 };
const files = execFileSync(
  "git",
  staged
    ? ["diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z"]
    : ["ls-files", "--cached", "--deduplicate", "-z"],
  options,
)
  .split("\0")
  .filter(Boolean);

if (files.length === 0) process.exit(0);

let found = false;
for (const file of files) {
  const name = basename(file);
  if (
    (name === ".env" || name.startsWith(".env.")) &&
    name !== ".env.example"
  ) {
    console.error(`${JSON.stringify(file)}: .env 파일이 추적되고 있습니다.`);
    found = true;
  }
}

const prefixes = [
  "sk-[A-Za-z0-9_-]{20,}", // OpenAI, Anthropic
  "sb_secret_[A-Za-z0-9_-]{12,}",
  "eyJ[A-Za-z0-9_-]+\\.eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]{16,}", // JWT
  "gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}",
  "(AKIA|ASIA)[A-Z0-9]{16}",
  "https://(canary\\.|ptb\\.)?discord(app)?\\.com/api(/v[0-9]+)?/webhooks/[0-9]+/[A-Za-z0-9_-]{20,}",
  "-----BEGIN ([A-Z]+ )*PRIVATE KEY-----",
];
const demoKey = [
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
  "eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9",
  "CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0",
].join(".");
const demoEntry = `"dev:local": "VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=${demoKey} vite"`;

const matches = spawnSync(
  "git",
  [
    "--literal-pathspecs",
    "grep",
    "-I",
    "-n",
    "-z",
    "-E",
    ...(staged ? ["--cached"] : []),
    "-e",
    prefixes.join("|"),
    "--",
    ...(staged ? files : []),
  ],
  options,
);
if (matches.status !== 0 && matches.status !== 1) {
  console.error("Git에서 시크릿 검사를 완료하지 못했습니다.");
  process.exit(1);
}

for (const [, file, line, content] of matches.stdout.matchAll(
  /([^\0]+)\0(\d+)\0([^\n]*)\n/g,
)) {
  if (
    file === "package.json" &&
    content.trim().replace(/,$/, "") === demoEntry
  ) {
    continue;
  }
  console.error(
    `${JSON.stringify(file)}:${line}: 시크릿으로 보이는 값이 있습니다.`,
  );
  found = true;
}

if (found) process.exitCode = 1;
