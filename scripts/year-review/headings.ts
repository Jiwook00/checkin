// 이미 확인한 연말 결산에 열한 달 소제목(timeline의 heading)만 채운다 (Deno 2.x, #316)
//
//   deno run -A --no-lock --config supabase/functions/parse-content/deno.json \
//     scripts/year-review/headings.ts [--year 2026] [--base db | --base <draft.json>] [--out <파일>]
//
// - AI를 부르지 않는다. owner가 확인한 내용(shelves·questions·themes·awards·plans 등)은 한 글자도 바꾸지 않고,
//   제목이 "N월 회고"뿐인 칸에 글의 첫 소제목만 더한다 (fillTimelineHeadings, V59). 이미 heading이 있는 칸은 그대로다
// - --base db(기본): 운영 DB의 checkin_year_reviews.data에서 시작한다. 이미 올라간 내용 그대로라 가장 안전하다
// - --base <파일>: 손으로 고친 draft.json에서 시작한다 (_로 시작하는 검토용 키도 그대로 둔다)
// - 운영 DB는 service role로 SELECT만 한다 (VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY). 아무것도 쓰지 않는다
// - 결과는 local/checkout-<year>/draft.headings.json (git 제외). 올리는 것은 owner 확인 뒤 upload.ts로 따로 한다

import { createClient } from "@supabase/supabase-js";
import {
  fillTimelineHeadings,
  type YearReviewData,
} from "../../src/lib/year-review.ts";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = Deno.args;
const opt = (name: string) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const year = Number(opt("--year") ?? 2026);
const base = opt("--base") ?? "db";
const out = opt("--out") ?? `${ROOT}local/checkout-${year}/draft.headings.json`;

async function env(name: string): Promise<string> {
  const fromShell = Deno.env.get(name);
  if (fromShell) return fromShell;
  const raw = await Deno.readTextFile(`${ROOT}.env`).catch(() => "");
  const m = raw.match(new RegExp(`^${name}=(.*)$`, "m"));
  if (!m?.[1]) throw new Error(`${name}이 셸 환경변수나 .env에 없어요`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

const sb = createClient(
  await env("VITE_SUPABASE_URL"),
  await env("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false } },
);

let draft: YearReviewData & Record<string, unknown>;
if (base === "db") {
  const { data, error } = await sb
    .from("checkin_year_reviews")
    .select("data")
    .eq("year", year)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error(`checkin_year_reviews에 ${year}년 행이 없어요`);
  draft = data.data as YearReviewData & Record<string, unknown>;
} else {
  draft = JSON.parse(await Deno.readTextFile(base));
}

// 소제목이 필요한 칸(제목이 "N월 회고"뿐)의 글만 받는다
const ids = [
  ...new Set(
    draft.timeline.flatMap((row) =>
      row.cells.flatMap((cell) => (cell ? [cell.retroId] : [])),
    ),
  ),
];
const { data: rows, error } = await sb
  .from("checkin_retrospectives")
  .select("id, content_markdown")
  .in("id", ids);
if (error) throw new Error(error.message);
const contents = new Map(
  (rows ?? []).map((r: { id: string; content_markdown: string | null }) => [
    r.id,
    r.content_markdown ?? "",
  ]),
);

const {
  data: filledDraft,
  filled,
  missing,
} = fillTimelineHeadings(draft, contents);
await Deno.mkdir(out.slice(0, out.lastIndexOf("/")), { recursive: true });
await Deno.writeTextFile(out, JSON.stringify(filledDraft, null, 2));

for (const row of filledDraft.timeline)
  for (const cell of row.cells)
    if (cell?.heading)
      console.log(`  ${row.who} · ${cell.title} → ${cell.heading}`);
console.log(`소제목 ${filled}칸을 채웠어요 → ${out}`);
if (missing.length)
  console.error(
    `✗ 글을 찾지 못한 칸 ${missing.length}개: ${missing.join(", ")}`,
  );
console.log(
  "운영 DB에는 아무것도 쓰지 않았어요. 올리려면 owner 확인 뒤 upload.ts --file 로 올리세요.",
);
