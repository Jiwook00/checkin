// 연말 결산 "체크아웃" 초안 만들기 (Deno 2.x, #309)
//
//   deno run -A --no-lock --config supabase/functions/parse-content/deno.json \
//     scripts/year-review/build.ts [--year 2026] [--cli | --no-ai]
//
// - 운영 DB를 service role로 SELECT만 한다 (VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY). 아무것도 쓰지 않는다
// - 숫자는 src/lib/year-review.ts가 계산하고, 코너 내용은 extract.ts가 글마다 AI(ANTHROPIC_API_KEY)로 뽑는다
// - 결과 (local/은 git 제외. 멤버 글 발췌가 들어가므로 밖으로 내보내지 않는다):
//     local/checkout-<year>/draft.json        YearReviewData + 검토용 키(_로 시작, 올릴 때 빠진다)
//     local/checkout-<year>/draft-review.md   코너별 요약표와 경고
//     local/checkout-<year>/ai-cache/<글 id>.json  글·프롬프트가 같으면 다시 부르지 않는다
// - 다시 돌려도 된다. 12월 회고가 들어오면 다시 돌리면 새 글만 AI를 부른다. 단, draft.json을 덮어쓰므로
//   손으로 고친 draft는 다른 이름으로 옮겨 두고 고친 내용을 새 초안에 옮긴다
// - --cli: API 키 대신 Claude Code 구독(`claude -p`)으로 뽑는다 (모델·프롬프트는 같다)
// - --cover: 표지 사진을 검사하고 로컬 검토 파일을 만든다 (macOS sips·ffmpeg 필요). --recheck-photos로 캐시 갱신
// - --no-ai: AI를 부르지 않고 캐시에 있는 결과만 쓴다 (숫자만 다시 볼 때)
// - 사람별 단계(#328, people.ts): 글마다 뽑기 뒤에 사람마다 글 전체를 읽혀 뽑는다. 결과는
//     local/checkout-<year>/people.json         YearReviewPerson[] (+ _로 시작하는 검토용 키)
//     local/checkout-<year>/people-review.md    사람별 검토 문서 (장마다 나온 값, 비어 있는 장)
//   나의 기록 문구는 local/checkout-<year>/records.json에서 읽는다 (people.ts 맨 위 참고)

import { createClient } from "@supabase/supabase-js";
import {
  computeYearStats,
  excerptInSource,
  isNoticePost,
  pickImages,
  retroPlainText,
  statAwards,
  type YearReviewData,
  type YearReviewEntry,
  type YearReviewShelf,
  type YearReviewSourcePost,
} from "../../src/lib/year-review.ts";
import {
  allExcerpts,
  apiComplete,
  cliComplete,
  EXTRACT_MODEL,
  extractPost,
  type Excerpted,
  PROMPT_VERSION,
  type PostExtract,
  type ShelfKey,
} from "./extract.ts";
import { buildCoverDraft } from "./cover-draft.ts";
import { buildPeople, peopleReview } from "./people.ts";

const ROOT = new URL("../..", import.meta.url).pathname;
const args = Deno.args;
const year = Number(args[args.indexOf("--year") + 1] || 2026) || 2026;
const useAi = !args.includes("--no-ai");
const OUT = `${ROOT}local/checkout-${year}`;

async function env(name: string): Promise<string> {
  const fromShell = Deno.env.get(name);
  if (fromShell) return fromShell;
  const raw = await Deno.readTextFile(`${ROOT}.env`).catch(() => "");
  const m = raw.match(new RegExp(`^${name}=(.*)$`, "m"));
  if (!m?.[1]) throw new Error(`${name}이 셸 환경변수나 .env에 없어요`);
  return m[1].trim().replace(/^["']|["']$/g, "");
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// --- 운영 DB 읽기 -------------------------------------------------------------------

const sb = createClient(
  await env("VITE_SUPABASE_URL"),
  await env("SUPABASE_SERVICE_ROLE_KEY"),
  {
    auth: { persistSession: false },
  },
);
const must = <T>(r: {
  data: T | null;
  error: { message: string } | null;
}): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

const rows = must(
  await sb
    .from("checkin_retrospectives")
    .select(
      "id, member_id, title, session, created_at, content_markdown, source_url, checkin_members(nickname)",
    )
    .like("session", `${year}-%`)
    .order("created_at"),
) as unknown as {
  id: string;
  member_id: string;
  title: string;
  session: string;
  created_at: string;
  content_markdown: string | null;
  source_url: string | null;
  checkin_members: { nickname: string } | null;
}[];
const posts = rows.map((r) => ({
  id: r.id,
  memberId: r.member_id,
  nickname: r.checkin_members?.nickname ?? "?",
  title: r.title,
  session: r.session,
  createdAt: r.created_at,
  content: r.content_markdown ?? "",
  sourceUrl: r.source_url,
}));
const ids = posts.map((p) => p.id);
const comments = must(
  await sb
    .from("checkin_comments")
    .select("id, retrospective_id, member_id, created_at")
    .in("retrospective_id", ids),
) as {
  id: string;
  retrospective_id: string;
  member_id: string;
  created_at: string;
}[];
const reactions = must(
  await sb
    .from("checkin_reactions")
    .select("target_type, target_id, created_at"),
) as {
  target_type: "retrospective" | "comment";
  target_id: string;
  created_at: string;
}[];
const questionRows = must(
  await sb
    .from("checkin_session_questions")
    .select("session, question")
    .eq("status", "approved")
    .like("session", `${year}-%`),
) as { session: string; question: string }[];

// --- 숫자 -------------------------------------------------------------------------------

// 통계·뽑기에서 뺄 글. 운영 DB 글은 지우지 않는다
const EXCLUDED_POSTS: { id: string; reason: string }[] = [
  // 2026-07 두도 같은 글 두 번 올림: 먼저 올린 "워크트리 그는 신이야."를 빼고 고쳐 올린 글(댓글·반응 있음)을 남긴다 (owner 결정)
  { id: "044743c6-dba0-47a8-8541-b212f427cb26", reason: "같은 글 중복 올림" },
];
const excludeIds = EXCLUDED_POSTS.map((x) => x.id);

const computed = computeYearStats({
  year,
  posts,
  excludeIds,
  comments: comments.map((c) => ({
    id: c.id,
    retrospectiveId: c.retrospective_id,
    memberId: c.member_id,
    createdAt: c.created_at,
  })),
  reactions: reactions.map((r) => ({
    targetType: r.target_type,
    targetId: r.target_id,
    createdAt: r.created_at,
  })),
});
const warnings: string[] = [];
const yearPosts = posts.filter(
  (p) => !isNoticePost(p.title) && !excludeIds.includes(p.id),
);
for (const x of EXCLUDED_POSTS) {
  const p = posts.find((q) => q.id === x.id);
  if (p)
    warnings.push(
      `제외 목록이라 뺐어요 (${x.reason}): ${p.session} ${p.nickname} "${p.title}"`,
    );
}
for (const p of posts.filter((p) => isNoticePost(p.title)))
  warnings.push(`공지글이라 뺐어요: ${p.session} ${p.nickname} "${p.title}"`);
const seen = new Map<string, YearReviewSourcePost>();
for (const p of yearPosts) {
  const k = `${p.memberId}/${p.session}`;
  const prev = seen.get(k);
  if (prev)
    warnings.push(
      `같은 달 2편 (둘 다 셌어요. 중복 올림이면 알려 주세요): ${p.session} ${p.nickname} "${prev.title}" / "${p.title}"`,
    );
  seen.set(k, p);
  if (!retroPlainText(p.content).trim())
    warnings.push(
      `본문이 비어 있어 글자 0자·AI 뽑기 없음: ${p.session} ${p.nickname} "${p.title}"`,
    );
}

// --- AI 뽑기 ------------------------------------------------------------------------------

const monthOf = (p: YearReviewSourcePost) => Number(p.session.slice(5, 7));
const questionOf = (month: number) =>
  questionRows.find((q) => Number(q.session.slice(5, 7)) === month)?.question ??
  null;
const complete = !useAi
  ? null
  : args.includes("--cli")
    ? cliComplete()
    : apiComplete(await env("ANTHROPIC_API_KEY"));
await Deno.mkdir(`${OUT}/ai-cache`, { recursive: true });
const extracts = new Map<string, PostExtract>();
let called = 0;

async function runExtract(p: YearReviewSourcePost, janResolutions: string[]) {
  const text = retroPlainText(p.content, { keepImages: true });
  if (!retroPlainText(p.content).trim()) return;
  const input = {
    who: p.nickname,
    month: monthOf(p),
    title: p.title,
    question: questionOf(monthOf(p)),
    janResolutions,
    text,
  };
  const key = await sha256(
    JSON.stringify({ PROMPT_VERSION, EXTRACT_MODEL, input }),
  );
  const file = `${OUT}/ai-cache/${p.id}.json`;
  const bad = (r: PostExtract) =>
    allExcerpts(r).filter((e) => !excerptInSource(e, p.content));
  const cached = await Deno.readTextFile(file)
    .then(JSON.parse)
    .catch(() => null);
  // 캐시가 있어도 발췌가 원문에 그대로 없으면 다시 뽑는다
  if (cached?.key === key && (!useAi || !bad(cached.result).length))
    return void extracts.set(p.id, cached.result);
  if (!useAi)
    return void warnings.push(
      `캐시가 없어 코너 내용이 빠졌어요 (--no-ai): ${p.session} ${p.nickname}`,
    );
  try {
    let badExcerpts = cached?.key === key ? bad(cached.result) : [];
    let result: PostExtract | undefined;
    // 발췌가 원문에 그대로 없으면 그 발췌를 알려 주고 두 번까지 다시 뽑는다
    for (let attempt = 0; attempt < 3; attempt += 1) {
      result = await extractPost(complete!, { ...input, badExcerpts });
      called += 1;
      badExcerpts = bad(result);
      if (!badExcerpts.length) break;
    }
    extracts.set(p.id, result!);
    await Deno.writeTextFile(file, JSON.stringify({ key, result }, null, 2));
  } catch (err) {
    warnings.push(
      `AI 뽑기 실패: ${p.session} ${p.nickname} "${p.title}" — ${(err as Error).message}`,
    );
  }
}

async function inBatches(
  list: YearReviewSourcePost[],
  fn: (p: YearReviewSourcePost) => Promise<void>,
) {
  for (let i = 0; i < list.length; i += 4)
    await Promise.all(list.slice(i, i + 4).map(fn));
}
// 1월 다짐을 먼저 뽑아야 뒤 달 글에서 그 다짐의 흐름을 찾는다
await inBatches(
  yearPosts.filter((p) => monthOf(p) === 1),
  (p) => runExtract(p, []),
);
const janOf = (memberId: string) =>
  yearPosts
    .filter((p) => p.memberId === memberId && monthOf(p) === 1)
    .flatMap((p) => extracts.get(p.id)?.resolutions.map((r) => r.text) ?? []);
await inBatches(
  yearPosts.filter((p) => monthOf(p) !== 1),
  (p) => runExtract(p, janOf(p.memberId)),
);

if (args.includes("--cover")) {
  // 개인 체크아웃에 합칠 표지 데이터와 업로드 목록은 별도 로컬 초안이다.
  await buildCoverDraft(
    OUT,
    year,
    yearPosts,
    (id) => {
      const extracted = extracts.get(id);
      return {
        topics: extracted?.topics.map((topic) => topic.theme) ?? [],
        shelves: extracted?.shelf.map((item) => item.name) ?? [],
      };
    },
    args.includes("--recheck-photos"),
  );
}

// --- 발췌 확인과 조립 ------------------------------------------------------------------------

let droppedImages = 0;
function entry(
  p: YearReviewSourcePost,
  x: Excerpted,
  where: string,
): YearReviewEntry {
  if (!excerptInSource(x.excerpt, p.content)) {
    warnings.push(
      `발췌가 원문에 그대로 없어요 (${where}): ${p.session} ${p.nickname} "${x.excerpt.slice(0, 40)}…"`,
    );
  }
  const images = pickImages(x.images, p.content);
  droppedImages += x.images.length - images.length;
  return {
    retroId: p.id,
    who: p.nickname,
    month: monthOf(p),
    title: p.title,
    excerpt: x.excerpt,
    images,
  };
}
const withPost = yearPosts.flatMap((p) =>
  extracts.has(p.id) ? [{ p, x: extracts.get(p.id)! }] : [],
);

const people = [...computed.members]
  .sort((a, b) => b.posts - a.posts)
  .map((m) => m.who);
const order = (who: string) => people.indexOf(who);

const SHELF_META: Record<
  ShelfKey,
  { title: string; noun?: string; by: string }
> = {
  game: { title: "게임", by: "플레이 기록" },
  homecook: { title: "집밥", noun: "부엌", by: "모임의 부엌" },
  restaurant: { title: "맛집", noun: "지도", by: "모임의 지도" },
  music: { title: "노래", noun: "플레이리스트", by: "모임의 플레이리스트" },
  made: { title: "직접 만든 것", by: "퇴근 후 DIY" },
  bought: { title: "잘 산 것", by: "지갑이 열린 순간" },
};
const allShelfItems = withPost.flatMap(({ p, x }) =>
  x.shelf.map((s) => ({
    key: s.category,
    name: s.name,
    meta: `${p.nickname} · ${monthOf(p)}월${s.meta ? ` · ${s.meta}` : ""}`,
    entry: entry(p, s, `서랍 ${s.category}`),
  })),
);
const shelves: YearReviewShelf[] = (Object.keys(SHELF_META) as ShelfKey[]).map(
  (key) => {
    const all = allShelfItems.filter((i) => i.key === key);
    // 6칸: 사람을 돌아가며 고르고 달 순서로 놓는다
    const queues = new Map<string, typeof all>();
    for (const i of all)
      queues.set(i.entry.who, [...(queues.get(i.entry.who) ?? []), i]);
    const picked: typeof all = [];
    while (picked.length < 6 && [...queues.values()].some((q) => q.length)) {
      for (const q of queues.values())
        if (q.length && picked.length < 6) picked.push(q.shift()!);
    }
    const meta = SHELF_META[key];
    const top = [...queues.keys()].sort(
      (a, b) =>
        all.filter((i) => i.entry.who === b).length -
        all.filter((i) => i.entry.who === a).length,
    )[0];
    const solo =
      top &&
      meta.noun &&
      all.filter((i) => i.entry.who === top).length * 2 > all.length;
    return {
      key,
      title: meta.title,
      by: solo ? `${top}의 ${meta.noun}` : meta.by,
      items: picked
        .sort((a, b) => a.entry.month - b.entry.month)
        .map((i) => ({ name: i.name, meta: i.meta, entry: i.entry })),
    };
  },
);

const questions = questionRows
  .map((q) => ({ month: Number(q.session.slice(5, 7)), question: q.question }))
  .sort((a, b) => a.month - b.month)
  .map((q) => ({
    ...q,
    answers: withPost
      .filter(({ p, x }) => monthOf(p) === q.month && x.answer)
      .map(({ p, x }) => ({
        who: p.nickname,
        answer: x.answer!.answer,
        note: x.answer!.note,
        entry: entry(p, x.answer!, `${q.month}월 질문`),
      }))
      .sort((a, b) => order(a.who) - order(b.who)),
  }));

const topicNames = [
  ...new Set(withPost.flatMap(({ x }) => x.topics.map((t) => t.theme))),
];
const themes = topicNames
  .map((title) => {
    const hits = withPost.flatMap(({ p, x }) =>
      x.topics
        .filter((t) => t.theme === title)
        .map((t) => entry(p, t, `교집합 ${title}`)),
    );
    const months = [...new Set(hits.map((e) => e.month))].sort((a, b) => a - b);
    const first = hits[0];
    return {
      title,
      when:
        months.length >= 6
          ? "1년 내내"
          : months.length <= 3
            ? months.map((m) => `${m}월`).join(" · ")
            : `${months[0]}월 → ${months.at(-1)}월`,
      quote: first
        ? `“${first.excerpt.slice(0, 40)}${first.excerpt.length > 40 ? "…" : ""}” ${first.who}, ${first.month}월`
        : "",
      people: people
        .map((who) => ({
          who,
          entries: hits.filter((e) => e.who === who).slice(0, 3),
        }))
        .filter((x) => x.entries.length),
    };
  })
  .filter((t) => t.people.length >= 2)
  .sort((a, b) => b.people.length - a.people.length);

const plans = people.flatMap((who) => {
  const jan = withPost.filter(
    ({ p, x }) =>
      p.nickname === who && monthOf(p) === 1 && x.resolutions.length,
  );
  if (!jan.length) return [];
  const { p, x } = jan[0]!;
  const steps = withPost
    .filter(({ p: q }) => q.nickname === who && monthOf(q) > 1)
    .flatMap(({ p: q, x: y }) =>
      y.followups.map((f) => ({
        month: monthOf(q),
        text: f.text,
        entry: entry(q, f, "1월 다짐 흐름"),
      })),
    );
  return [
    {
      who,
      jan: {
        text: x.resolutions.map((r) => r.text).join(", "),
        entry: entry(p, x.resolutions[0]!, "1월 다짐"),
      },
      steps,
    },
  ];
});

const shelfCount = (key: ShelfKey) => {
  const counts = new Map<string, number>();
  for (const i of allShelfItems.filter((i) => i.key === key))
    counts.set(i.entry.who, (counts.get(i.entry.who) ?? 0) + 1);
  const best = Math.max(0, ...counts.values());
  return {
    best,
    winners: [...counts]
      .filter(([, n]) => n === best && best > 0)
      .map(([w]) => w),
  };
};
const [calendar, first, saga, talk, short] = statAwards(
  computed.members,
  computed.stats.meetings,
);
const food = shelfCount("restaurant"),
  cook = shelfCount("homecook"),
  dj = shelfCount("music");
const awards = [
  calendar!,
  first!,
  saga!,
  talk!,
  {
    id: "map",
    name: "동네 미식 지도",
    rule: "맛집을 가장 많이 알려 준 사람",
    winners: food.winners,
    stat: `맛집 ${food.best}곳`,
  },
  {
    id: "kitchen",
    name: "모임의 부엌",
    rule: "집밥을 가장 많이 보여 준 사람",
    winners: cook.winners,
    stat: `요리 ${cook.best}가지`,
  },
  {
    id: "dj",
    name: "모임의 DJ",
    rule: "노래를 가장 많이 추천한 사람",
    winners: dj.winners,
    stat: `노래·앨범 ${dj.best}개`,
  },
  short!,
];

const data: YearReviewData = {
  year,
  people,
  stats: computed.stats,
  months: computed.months,
  timeline: computed.timeline.sort((a, b) => order(a.who) - order(b.who)),
  shelves,
  questions,
  themes,
  awards,
  plans,
};

// --- 쓰기 --------------------------------------------------------------------------------------

if (droppedImages)
  warnings.push(
    `사진 ${droppedImages}장을 뺐어요 (원문에 없는 주소·노션 임시 주소·항목당 4장 초과)`,
  );

const draft = {
  _note:
    "_로 시작하는 키는 검토용이라 올릴 때 빠집니다. 나머지를 고친 뒤 upload.ts로 올립니다",
  _generatedAt: new Date().toISOString(),
  _model: EXTRACT_MODEL,
  _warnings: warnings,
  _shelfCandidates: allShelfItems,
  _members: computed.members,
  ...data,
};
await Deno.writeTextFile(
  `${OUT}/draft.json`,
  JSON.stringify(draft, null, 2) + "\n",
);

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const md: string[] = [
  `# ${year} 체크아웃 초안 검토`,
  "",
  `만든 시각 ${draft._generatedAt} · 뽑기 모델 ${EXTRACT_MODEL} · 경고 ${warnings.length}건`,
  "",
];
const s = data.stats;
md.push("## 01 숫자", "", "| 항목 | 값 |", "| --- | --- |");
md.push(
  `| 모임 | ${s.meetings}번 |`,
  `| 회고 | ${s.posts}편 (${s.members}명) |`,
  `| 글자 (공백 뺌) | ${s.chars.toLocaleString("ko-KR")}자 |`,
);
md.push(
  `| 댓글·반응 | 댓글 ${s.comments} · 반응 ${s.reactions} (${s.engagementSince ?? "-"}부터) |`,
  `| 가장 먼저 올린 사람 | ${s.firstPoster.who.join("·")} ${s.firstPoster.count}번 |`,
);
md.push(
  `| 달별 글 수 | ${data.months.map((m) => `${m.month}월 ${m.posts}`).join(" · ")} |`,
  "",
);
md.push(
  "| 사람 | 글 | 달 | 글자 | 댓글 | 1등 |",
  "| --- | --- | --- | --- | --- | --- |",
);
for (const m of computed.members)
  md.push(
    `| ${m.who} | ${m.posts} | ${m.months} | ${m.chars.toLocaleString("ko-KR")} | ${m.comments} | ${m.firsts} |`,
  );
md.push(
  "",
  "## 02 올해의 ○○ (서랍)",
  "",
  "화면에 놓을 6칸입니다. 후보 전체는 draft.json의 `_shelfCandidates`에 있어요.",
  "",
);
for (const sh of shelves) {
  md.push(
    `### ${sh.title} — ${sh.by} (후보 ${allShelfItems.filter((i) => i.key === sh.key).length}개)`,
    "",
    "| 이름 | 누가·언제 | 발췌 | 사진 |",
    "| --- | --- | --- | --- |",
  );
  for (const i of sh.items)
    md.push(
      `| ${cell(i.name)} | ${cell(i.meta)} | ${cell(i.entry.excerpt)} | ${i.entry.images.length} |`,
    );
  md.push("");
}
md.push("## 03 공통 질문", "");
for (const q of questions) {
  md.push(
    `### ${q.month}월 — ${q.question}`,
    "",
    "| 누구 | 답 | 한마디 |",
    "| --- | --- | --- |",
  );
  for (const a of q.answers)
    md.push(`| ${a.who} | ${cell(a.answer)} | ${cell(a.note)} |`);
  md.push("");
}
md.push(
  "## 04 우리의 교집합",
  "",
  "| 주제 | 언제 | 사람 (글 수) |",
  "| --- | --- | --- |",
);
for (const t of themes)
  md.push(
    `| ${t.title} | ${t.when} | ${t.people.map((x) => `${x.who}(${x.entries.length})`).join(", ")} |`,
  );
md.push("");
for (const t of themes) {
  md.push(`<details><summary>${t.title} 발췌</summary>`, "");
  for (const x of t.people)
    for (const e of x.entries)
      md.push(`- ${x.who} ${e.month}월 「${e.title}」: ${cell(e.excerpt)}`);
  md.push("", "</details>", "");
}
md.push(
  "## 05 어워드",
  "",
  "| 상 | 기준 | 받는 사람 | 기록 |",
  "| --- | --- | --- | --- |",
);
for (const a of awards)
  md.push(
    `| ${a.name} | ${a.rule} | ${a.winners.join("·") || "-"} | ${a.stat} |`,
  );
md.push(
  "",
  "## 06 제목으로 읽는 열한 달",
  "",
  `| 사람 | ${data.months.map((m) => `${m.month}월`).join(" | ")} |`,
  `| --- | ${data.months.map(() => "---").join(" | ")} |`,
);
for (const r of data.timeline)
  md.push(
    `| ${r.who} | ${r.cells.map((c) => (c ? cell(c.heading ? `${c.title} → ${c.heading}` : c.title) : "")).join(" | ")} |`,
  );
md.push("", "## 07 1월의 나에게서", "");
for (const pl of plans) {
  md.push(`- **${pl.who}** 1월: ${pl.jan.text}`);
  for (const st of pl.steps) md.push(`  - ${st.month}월: ${st.text}`);
}
md.push(
  "",
  `## 경고 (${warnings.length})`,
  "",
  ...warnings.map((w) => `- ${w}`),
  "",
);
await Deno.writeTextFile(`${OUT}/draft-review.md`, md.join("\n"));

// --- 사람별 (#328) -----------------------------------------------------------------------------

const yearPostIds = new Set(yearPosts.map((p) => p.id));
const commentsSince =
  comments
    .filter((c) => yearPostIds.has(c.retrospective_id))
    .map((c) => c.created_at)
    .sort()[0]
    ?.slice(0, 7) ?? null;
const personStage = await buildPeople({
  year,
  out: OUT,
  posts,
  excludeIds,
  topicsOf: (id) => extracts.get(id)?.topics,
  members: computed.members,
  meetings: computed.stats.meetings,
  commentsSince,
  questionOf,
  complete,
  sha256,
});
called += personStage.calls;
const peopleGeneratedAt = new Date().toISOString();
await Deno.writeTextFile(
  `${OUT}/people.json`,
  JSON.stringify(
    {
      _note:
        "_로 시작하는 키는 검토용이라 올릴 때 빠집니다. people의 값을 고친 뒤 upload.ts --people로 올립니다",
      _generatedAt: peopleGeneratedAt,
      _model: EXTRACT_MODEL,
      _warnings: personStage.warnings,
      year,
      people: personStage.people,
    },
    null,
    2,
  ) + "\n",
);
await Deno.writeTextFile(
  `${OUT}/people-review.md`,
  peopleReview(personStage.people, {
    generatedAt: peopleGeneratedAt,
    model: EXTRACT_MODEL,
    warnings: personStage.warnings,
  }),
);

console.log(
  `글 ${s.posts}편 · 글자 ${s.chars} · AI 호출 ${called}건 · 경고 ${warnings.length}건`,
);
console.log(`→ ${OUT}/draft.json\n→ ${OUT}/draft-review.md`);
console.log(
  `사람별 ${personStage.people.length}명 · 경고 ${personStage.warnings.length}건\n→ ${OUT}/people.json\n→ ${OUT}/people-review.md`,
);
