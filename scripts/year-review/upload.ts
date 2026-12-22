// 고친 연말 결산 초안을 운영 DB에 올린다 (Deno 2.x, #309)
//
//   deno run -A --no-lock --config supabase/functions/parse-content/deno.json \
//     scripts/year-review/upload.ts [--year 2026] [--file local/checkout-2026/draft.json] [--yes] [--publish]
//     scripts/year-review/upload.ts --people [--year 2026] [--file local/checkout-2026/people.json] [--yes]
//     scripts/year-review/upload.ts --cover --picks <picks.json> [--lines <lines.json>] [--assets-root <dir>] [--dry-run | --yes]
//
// - 기본은 확인만 한다(아무것도 쓰지 않음). --yes를 붙여야 checkin_year_reviews에 upsert한다
// - --publish: published_at을 지금으로 정한다. 없으면 이미 있는 값을 그대로 둔다
// - _로 시작하는 검토용 키는 빼고 올린다. 모든 항목의 글 id가 그해 글인지 확인하고, 아니면 올리지 않는다
// - --people(#328): 사람별 초안(people.json)을 checkin_year_review_people에 한 사람 한 줄로 upsert한다.
//   해·멤버·글 id·나의 기록을 확인하고(personProblems) 하나라도 어긋나면 아무도 올리지 않는다. 연말 결산 표는 건드리지 않는다
// - --cover(#395): 표지 사진 선택 파일(--picks)과 1년 요약 한 줄 파일(--lines, 없어도 됨)을 운영의 사람별 행에 합친다.
//   스토리지에 없는 표지 사진은 --assets-root(기본: 저장소의 부모 폴더) 기준 localFile을 올린다.
//   --yes 없이 또는 --dry-run이면 바꿀 행과 올릴 사진만 보인다. 문제가 하나라도 있으면 사진도 행도 쓰지 않는다
// - --drawer(V158): 서랍 칸 입력 파일(--input)대로 멤버의 선반 칸과 사진을 바꾼다. 입력 파일은 local에 둔다(이름·사진이 공개 저장소에 들어가면 안 된다).
//   {year, people:[{who, shelves:[{key, items:[{name, sub?, month?, file}]}]}]}, file은 사진 경로(상대 경로면 --assets-root 기준).
//   사진은 JPEG 변환·메타데이터 제거·크기 검사 뒤 year-review/<해>/drawer/<sha256>.jpg로 올린다.
//   --yes 없이 또는 --dry-run이면 바뀔 칸과 올릴 사진만 보인다. 문제가 하나라도 있으면 사진도 데이터도 쓰지 않는다
// - 운영 반영이므로 owner가 초안을 확인한 뒤에만 돌린다 (AGENTS.md "운영 반영은 메인테이너만")

import { createClient } from "@supabase/supabase-js";
import type {
  YearReviewData,
  YearReviewPerson,
} from "../../src/lib/year-review.ts";
import { personProblems } from "../../src/lib/year-review-person.ts";
import { mergeCover, type CoverLines, type CoverPicks } from "./cover-merge.ts";
import {
  mergeDrawer,
  type DrawerInput,
} from "../../src/lib/year-review-drawer.ts";
import { prepareDrawerPhoto } from "./drawer-photos.ts";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = Deno.args;
const opt = (name: string) =>
  args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const year = Number(opt("--year") ?? 2026);
const people = args.includes("--people");
const file =
  opt("--file") ??
  `${ROOT}local/checkout-${year}/${people ? "people" : "draft"}.json`;

async function env(name: string): Promise<string> {
  const fromShell = Deno.env.get(name);
  if (fromShell) return fromShell;
  const raw = await Deno.readTextFile(`${ROOT}.env`).catch(() => "");
  const m = raw.match(new RegExp(`^${name}=(.*)$`, "m"));
  if (!m?.[1]) throw new Error(`${name}이 셸 환경변수나 .env에 없어요`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

if (people) {
  await uploadPeople();
  Deno.exit(0);
}
if (args.includes("--drawer")) {
  await uploadDrawer();
  Deno.exit(0);
}
if (args.includes("--cover")) {
  await uploadCover();
  Deno.exit(0);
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
  if (k === "retroId" && typeof v === "string" && v) retroIds.add(v);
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

async function uploadPeople() {
  const draft = JSON.parse(await Deno.readTextFile(file)) as {
    year: number;
    people: YearReviewPerson[];
  };
  // _로 시작하는 검토용 키는 빼고 올린다
  const list = (draft.people ?? []).map(
    (p) =>
      Object.fromEntries(
        Object.entries(p).filter(([k]) => !k.startsWith("_")),
      ) as unknown as YearReviewPerson,
  );
  const sb = createClient(
    await env("VITE_SUPABASE_URL"),
    await env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false } },
  );
  const [{ data: posts, error: e1 }, { data: members, error: e2 }] =
    await Promise.all([
      sb
        .from("checkin_retrospectives")
        .select("id")
        .like("session", `${year}-%`),
      sb.from("checkin_members").select("id"),
    ]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  const ctx = {
    year,
    retroIds: new Set((posts ?? []).map((r: { id: string }) => r.id)),
    memberIds: new Set((members ?? []).map((r: { id: string }) => r.id)),
  };
  const problems = [
    ...(draft.year === year
      ? []
      : [`people.json의 year(${draft.year})가 --year(${year})와 달라요`]),
    ...(list.length ? [] : ["people가 비어 있어요"]),
    ...list.flatMap((p) => personProblems(p, ctx)),
  ];
  const ids = list.map((p) => p.memberId);
  if (new Set(ids).size !== ids.length)
    problems.push("같은 멤버가 두 번 있어요");
  console.log(
    `${year} 사람별 체크아웃 ${list.length}명: ${list
      .map(
        (p) =>
          `${p.who}(한 줄 ${p.lines.length} · 이야기 ${p.stories.length} · 주제 ${p.themes.length})`,
      )
      .join(", ")}`,
  );
  if (problems.length) {
    console.error(
      `\n✗ 올리지 않았어요:\n${problems.map((p) => `  - ${p}`).join("\n")}`,
    );
    Deno.exit(1);
  }
  if (!args.includes("--yes")) {
    console.log("확인만 했어요. 올리려면 --yes를 붙이세요.");
    return;
  }
  const now = new Date().toISOString();
  const { error } = await sb.from("checkin_year_review_people").upsert(
    list.map((p) => ({
      year,
      member_id: p.memberId,
      data: p,
      updated_at: now,
    })),
    { onConflict: "year,member_id" },
  );
  if (error) throw new Error(error.message);
  console.log(
    `✓ checkin_year_review_people(${year})에 ${list.length}명을 올렸어요`,
  );
}

async function uploadCover() {
  const picksFile = opt("--picks");
  if (!picksFile) throw new Error("--picks <사진 선택 파일>이 필요해요");
  const linesFile = opt("--lines");
  const assetsRoot =
    opt("--assets-root") ?? new URL("..", `file://${ROOT}`).pathname;
  const write = args.includes("--yes") && !args.includes("--dry-run");
  const picks = JSON.parse(await Deno.readTextFile(picksFile)) as CoverPicks;
  const lines = linesFile
    ? (JSON.parse(await Deno.readTextFile(linesFile)) as CoverLines)
    : null;
  const sb = createClient(
    await env("VITE_SUPABASE_URL"),
    await env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false } },
  );
  const { data: found, error } = await sb
    .from("checkin_year_review_people")
    .select("data")
    .eq("year", year);
  if (error) throw new Error(error.message);
  const rows = (found ?? []).map((r: { data: YearReviewPerson }) => r.data);
  const merged = mergeCover(rows, picks, lines, year);
  const problems = [...merged.problems];

  // 스토리지에 이미 있는 표지 사진은 다시 올리지 않는다
  const { data: objects, error: listError } = await sb.storage
    .from("checkin-images")
    .list(`year-review/${year}/cover`, { limit: 1000 });
  if (listError) throw new Error(listError.message);
  const present = new Set((objects ?? []).map((o: { name: string }) => o.name));
  const pending = merged.photos.filter(
    (p) => !present.has(p.storagePath.split("/").pop()!),
  );
  const files = new Map<string, string>();
  for (const p of pending) {
    if (!p.localFile) {
      problems.push(`올릴 파일이 정해지지 않았어요: ${p.storagePath}`);
      continue;
    }
    const local = p.localFile.startsWith("/")
      ? p.localFile
      : `${assetsRoot.replace(/\/$/, "")}/${p.localFile}`;
    if (!(await Deno.stat(local).catch(() => null)))
      problems.push(`올릴 파일이 없어요: ${local}`);
    files.set(p.storagePath, local);
  }

  const before = new Map(rows.map((r) => [r.memberId, r]));
  for (const r of merged.rows) {
    const old = before.get(r.memberId)!;
    if (old === r) {
      console.log(`${r.who}: 그대로`);
      continue;
    }
    const photos = (r.cover ?? []).filter((c) => c.kind === "photo");
    const fresh = photos.filter((c) =>
      pending.some((p) => p.storagePath === (c as { src: string }).src),
    ).length;
    console.log(
      `${r.who}: 사진 ${photos.length}장(새로 올림 ${fresh}) · 한 줄 ${r.coverLine === old.coverLine ? "그대로" : r.coverLine ? `"${r.coverLine}"` : "없음"}`,
    );
  }
  console.log(
    `\n표지 사진 ${merged.photos.length}장 중 스토리지에 있는 것 ${merged.photos.length - pending.length}장, 올릴 것 ${pending.length}장`,
  );
  for (const p of pending) console.log(`  - ${p.storagePath}`);
  if (problems.length) {
    console.error(
      `\n✗ 아무것도 쓰지 않았어요:\n${problems.map((p) => `  - ${p}`).join("\n")}`,
    );
    Deno.exit(1);
  }
  if (!write) {
    console.log("\n확인만 했어요(dry-run). 쓰려면 --yes를 붙이세요.");
    return;
  }
  for (const [path, local] of files) {
    const { error: e } = await sb.storage
      .from("checkin-images")
      .upload(path, await Deno.readFile(local), {
        contentType: "image/jpeg",
        upsert: false,
      });
    if (e) throw new Error(`${path}: ${e.message}`);
  }
  const now = new Date().toISOString();
  const changed = merged.rows.filter((r) => before.get(r.memberId) !== r);
  const { error: upsertError } = await sb
    .from("checkin_year_review_people")
    .upsert(
      changed.map((p) => ({
        year,
        member_id: p.memberId,
        data: p,
        updated_at: now,
      })),
      { onConflict: "year,member_id" },
    );
  if (upsertError) throw new Error(upsertError.message);
  console.log(
    `✓ 표지 사진 ${files.size}장을 올리고 사람별 행 ${changed.length}개를 고쳤어요`,
  );
}

async function uploadDrawer() {
  const inputFile = opt("--input");
  if (!inputFile) throw new Error("--input <서랍 입력 파일>이 필요해요");
  const assetsRoot =
    opt("--assets-root") ?? new URL("..", `file://${ROOT}`).pathname;
  const write = args.includes("--yes") && !args.includes("--dry-run");
  const raw = JSON.parse(await Deno.readTextFile(inputFile)) as {
    year: number;
    people: {
      who: string;
      shelves: {
        key: string;
        items: {
          name: string;
          sub?: string;
          from?: string;
          month?: number;
          file: string;
        }[];
      }[];
    }[];
  };
  const problems: string[] = [];

  // 사진을 먼저 만들어 보고 경로(sha256)를 정한다
  const prepared = new Map<string, Uint8Array>();
  const input: DrawerInput = {
    year: raw.year,
    people: [],
  };
  for (const p of raw.people) {
    const shelves: DrawerInput["people"][number]["shelves"] = [];
    for (const sh of p.shelves) {
      const items: DrawerInput["people"][number]["shelves"][number]["items"] =
        [];
      for (const it of sh.items) {
        const local = it.file.startsWith("/")
          ? it.file
          : `${assetsRoot.replace(/\/$/, "")}/${it.file}`;
        const photo = await prepareDrawerPhoto(local);
        if ("reason" in photo) {
          problems.push(`${p.who}/${sh.key} ${it.name}: ${photo.reason}`);
          continue;
        }
        const path = `year-review/${year}/drawer/${photo.sha}.jpg`;
        prepared.set(path, photo.bytes);
        items.push({
          name: it.name,
          from: it.from,
          sub: it.sub,
          month: it.month,
          image: path,
        });
      }
      shelves.push({ key: sh.key, items });
    }
    input.people.push({ who: p.who, shelves });
  }

  const sb = createClient(
    await env("VITE_SUPABASE_URL"),
    await env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false } },
  );
  const { data: row, error } = await sb
    .from("checkin_year_reviews")
    .select("data")
    .eq("year", year)
    .single();
  if (error) throw new Error(error.message);
  const data = row.data as YearReviewData;
  const merged = mergeDrawer(
    data.shelves,
    data.people,
    input,
    year,
    (path) =>
      sb.storage.from("checkin-images").getPublicUrl(path).data.publicUrl,
  );
  problems.push(...merged.problems);

  const { data: objects, error: listError } = await sb.storage
    .from("checkin-images")
    .list(`year-review/${year}/drawer`, { limit: 1000 });
  if (listError) throw new Error(listError.message);
  const present = new Set((objects ?? []).map((o: { name: string }) => o.name));
  const pending = merged.photos.filter(
    (p) => !present.has(p.split("/").pop()!),
  );

  for (const p of input.people) {
    for (const sh of p.shelves) {
      const now = merged.shelves.find((s) => s.key === sh.key);
      const mine = (now?.items ?? []).filter((i) => i.entry.who === p.who);
      console.log(
        `${p.who} · ${sh.key}: ${mine.length}칸 — ${mine
          .map((i) => i.name + (i.entry.month ? `(${i.entry.month}월)` : ""))
          .join(", ")}`,
      );
    }
  }
  console.log(
    `\n사진 ${merged.photos.length}장 중 스토리지에 있는 것 ${merged.photos.length - pending.length}장, 올릴 것 ${pending.length}장`,
  );
  if (problems.length) {
    console.error(
      `\n✗ 아무것도 쓰지 않았어요:\n${problems.map((p) => `  - ${p}`).join("\n")}`,
    );
    Deno.exit(1);
  }
  if (!write) {
    console.log("\n문제 0건. 확인만 했어요(dry-run). 쓰려면 --yes를 붙이세요.");
    return;
  }
  for (const path of pending) {
    const { error: e } = await sb.storage
      .from("checkin-images")
      .upload(path, prepared.get(path)!, {
        contentType: "image/jpeg",
        upsert: false,
      });
    if (e) throw new Error(`${path}: ${e.message}`);
  }
  const { error: updateError } = await sb
    .from("checkin_year_reviews")
    .update({
      data: { ...data, shelves: merged.shelves },
      updated_at: new Date().toISOString(),
    })
    .eq("year", year);
  if (updateError) throw new Error(updateError.message);
  console.log(`✓ 사진 ${pending.length}장을 올리고 서랍을 고쳤어요`);
}
