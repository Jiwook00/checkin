// 고친 연말 결산 초안을 운영 DB에 올린다 (Deno 2.x, #309)
//
//   deno run -A --no-lock --config supabase/functions/parse-content/deno.json \
//     scripts/year-review/upload.ts [--year 2026] [--file local/checkout-2026/draft.json] [--yes] [--publish]
//
// - 기본은 확인만 한다(아무것도 쓰지 않음). --yes를 붙여야 checkin_year_reviews에 upsert한다
// - --publish: published_at을 지금으로 정한다. 없으면 이미 있는 값을 그대로 둔다
// - _로 시작하는 검토용 키는 빼고 올린다. 모든 항목의 글 id가 그해 글인지 확인하고, 아니면 올리지 않는다
// - 운영 반영이므로 owner가 초안을 확인한 뒤에만 돌린다 (AGENTS.md "운영 반영은 메인테이너만")

import { createClient } from "@supabase/supabase-js";
import type { YearReviewData } from "../../src/lib/year-review.ts";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = Deno.args;
const opt = (name: string) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const year = Number(opt("--year") ?? 2026);
const file = opt("--file") ?? `${ROOT}local/checkout-${year}/draft.json`;

async function env(name: string): Promise<string> {
  const fromShell = Deno.env.get(name);
  if (fromShell) return fromShell;
  const raw = await Deno.readTextFile(`${ROOT}.env`).catch(() => "");
  const m = raw.match(new RegExp(`^${name}=(.*)$`, "m"));
  if (!m?.[1]) throw new Error(`${name}이 셸 환경변수나 .env에 없어요`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const draft = JSON.parse(await Deno.readTextFile(file)) as Record<
  string,
  unknown
>;
const data = Object.fromEntries(
  Object.entries(draft).filter(([k]) => !k.startsWith("_")),
) as unknown as YearReviewData;

const problems: string[] = [];
if (data.year !== year)
  problems.push(`draft의 year(${data.year})가 --year(${year})와 달라요`);
for (const key of [
  "people",
  "months",
  "timeline",
  "shelves",
  "questions",
  "themes",
  "awards",
  "plans",
] as const) {
  if (!Array.isArray(data[key])) problems.push(`${key}가 배열이 아니에요`);
}
if (typeof data.stats?.posts !== "number")
  problems.push("stats.posts가 없어요");

// 모든 retroId를 모아 그해 글인지 본다
const retroIds = new Set<string>();
JSON.stringify(data, (k, v) => {
  if (k === "retroId" && typeof v === "string") retroIds.add(v);
  return v;
});

const sb = createClient(
  await env("VITE_SUPABASE_URL"),
  await env("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: { persistSession: false },
  },
);
const { data: found, error } = await sb
  .from("checkin_retrospectives")
  .select("id")
  .like("session", `${year}-%`)
  .in("id", [...retroIds]);
if (error) throw new Error(error.message);
const known = new Set((found ?? []).map((r: { id: string }) => r.id));
for (const id of retroIds)
  if (!known.has(id)) problems.push(`${year}년 글이 아닌 retroId: ${id}`);

const count = (k: keyof YearReviewData) =>
  Array.isArray(data[k]) ? (data[k] as unknown[]).length : 0;
console.log(
  `${year} 체크아웃: 글 ${data.stats?.posts}편 · 서랍 ${count("shelves")} · 질문 ${count("questions")} · 교집합 ${count("themes")} · 어워드 ${count("awards")} · 다짐 ${count("plans")} · 글 id ${retroIds.size}개`,
);
if (problems.length) {
  console.error(
    `\n✗ 올리지 않았어요:\n${problems.map((p) => `  - ${p}`).join("\n")}`,
  );
  Deno.exit(1);
}
if (!args.includes("--yes")) {
  console.log("확인만 했어요. 올리려면 --yes를 붙이세요.");
  Deno.exit(0);
}

const row: Record<string, unknown> = {
  year,
  data,
  updated_at: new Date().toISOString(),
};
if (args.includes("--publish")) row.published_at = new Date().toISOString();
const { error: upsertError } = await sb
  .from("checkin_year_reviews")
  .upsert(row, { onConflict: "year" });
if (upsertError) throw new Error(upsertError.message);
console.log(
  `✓ checkin_year_reviews(${year})에 올렸어요${row.published_at ? " (공개 시각 기록)" : ""}`,
);
