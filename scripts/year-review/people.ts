// 사람별 체크아웃 단계 (Deno 2.x, #328). build.ts가 글마다 뽑기를 마친 뒤 부른다.
//
// - 사람마다 글 전체를 한 번에 AI에 넣어(person.ts) 한 줄들·이어진 이야기·주제 대표 문장을 뽑는다
// - 자주 쓴 말·숫자·두드러진 숫자·첫 문장·겹친 사람은 코드로 만든다 (src/lib/year-review-person.ts)
// - 나의 기록은 owner가 정한 문구를 local/checkout-<year>/records.json에서 읽는다 (멤버 이야기라 저장소에 두지 않는다)
//     { "대니": [{ "name": "빈칸 없는 달력", "reason": "…" }], … }
// - AI 결과는 ai-cache/person-<멤버 id>.json에 캐시한다. 글·주제·프롬프트·모델이 같으면 다시 부르지 않는다

import type {
  YearReviewMemberStats,
  YearReviewPerson,
  YearReviewSourcePost,
} from "../../src/lib/year-review.ts";
import {
  cachedExtract,
  firstSentence,
  ownText,
  overlapFor,
  personLines,
  personPosts,
  personStories,
  personThemeQuotes,
  personThemes,
  reviewThemeMerge,
  standoutNumbers,
  THEMES_MAX,
  type PersonExtract,
} from "../../src/lib/year-review-person.ts";
import {
  frequentWords,
  wordSentences,
} from "../../src/lib/year-review-words.ts";
import type { Complete } from "./extract.ts";
import {
  extractPerson,
  mergeThemeNames,
  PERSON_MODEL,
  PERSON_PROMPT_VERSION,
  personInput,
  THEME_MERGE_VERSION,
  type ThemeMergeInput,
} from "./person.ts";

type Records = Record<string, { name: string; reason: string }[]>;

export async function buildPeople(args: {
  year: number;
  out: string;
  posts: YearReviewSourcePost[];
  excludeIds: string[];
  // 글 id → 그 글에서 뽑은 주제와 발췌 (extract.ts의 topics)
  topicsOf: (
    postId: string,
  ) => { theme: string; excerpt: string }[] | undefined;
  members: YearReviewMemberStats[];
  meetings: number;
  commentsSince: string | null;
  questionOf: (month: number) => string | null;
  complete: Complete | null;
  sha256: (text: string) => Promise<string>;
}): Promise<{ people: YearReviewPerson[]; warnings: string[]; calls: number }> {
  const warnings: string[] = [];
  const monthOf = (p: YearReviewSourcePost) => Number(p.session.slice(5, 7));
  const records: Records | null = await Deno.readTextFile(
    `${args.out}/records.json`,
  )
    .then(JSON.parse)
    .catch(() => null);
  if (!records)
    warnings.push(
      `나의 기록 문구 파일이 없어요: ${args.out}/records.json (모두 기록 없음)`,
    );

  const yearPosts = args.posts.filter(
    (p) => personPosts([p], p.memberId, args.excludeIds).length,
  );
  const memberIds = [...new Set(yearPosts.map((p) => p.memberId))];
  const whoOf = (id: string) =>
    yearPosts.find((p) => p.memberId === id)?.nickname ?? "?";
  const own = (p: YearReviewSourcePost) =>
    ownText(p.content, args.questionOf(monthOf(p)));
  const corpus = yearPosts.map(own);

  // 글마다 붙은 주제 이름을 모임 전체에서 한 번 묶는다 (캐시: ai-cache/themes-merge.json)
  const topicRows = yearPosts.flatMap((p) =>
    (args.topicsOf(p.id) ?? []).map((t) => ({ ...t, who: p.nickname })),
  );
  const mergeInput: ThemeMergeInput = {
    names: [...new Set(topicRows.map((t) => t.theme))].sort().map((name) => {
      const rows = topicRows.filter((t) => t.theme === name);
      return {
        name,
        posts: rows.length,
        people: [...new Set(rows.map((t) => t.who))],
        samples: rows.slice(0, 2).map((t) => t.excerpt.slice(0, 80)),
      };
    }),
  };
  let rename = (name: string) => name;
  let calls = 0;
  try {
    const { result } = await cachedExtract({
      file: `${args.out}/ai-cache/themes-merge.json`,
      key: await args.sha256(
        JSON.stringify({ THEME_MERGE_VERSION, PERSON_MODEL, mergeInput }),
      ),
      read: (f) => Deno.readTextFile(f).catch(() => null),
      write: (f, text) => Deno.writeTextFile(f, text),
      call: async () => {
        if (!args.complete) throw new Error("캐시가 없어요 (--no-ai)");
        calls += 1;
        return await mergeThemeNames(args.complete, mergeInput);
      },
    });
    const merged = reviewThemeMerge(
      mergeInput.names.map((n) => n.name),
      result.names,
    );
    rename = merged.rename;
    for (const p of merged.problems)
      warnings.push(`주제 이름 묶기: ${p} (그 이름은 그대로 둬요)`);
    const groups = new Map<string, string[]>();
    for (const n of mergeInput.names)
      groups.set(rename(n.name), [
        ...(groups.get(rename(n.name)) ?? []),
        n.name,
      ]);
    for (const [theme, from] of groups)
      if (from.length > 1 || from[0] !== theme)
        warnings.push(`주제 이름을 묶었어요: ${from.join(", ")} → ${theme}`);
  } catch (err) {
    warnings.push(
      `주제 이름을 묶지 못했어요 (글마다 붙은 이름 그대로) — ${(err as Error).message}`,
    );
  }

  const themesOf = new Map(
    memberIds.map((id) => [
      id,
      personThemes(
        personPosts(yearPosts, id).map((p) => ({
          month: monthOf(p),
          themes: (args.topicsOf(p.id) ?? []).map((t) => t.theme),
        })),
        rename,
      ),
    ]),
  );
  const all = memberIds.map((id) => ({
    memberId: id,
    who: whoOf(id),
    themes: themesOf.get(id)!.map((t) => t.title),
  }));

  const people: YearReviewPerson[] = [];
  // 사람마다 하나씩. 4명씩 같이 부르고, 경고는 사람 순서대로 모은다
  const one = async (
    memberId: string,
  ): Promise<{ person: YearReviewPerson; mine: string[] }> => {
    const mine: string[] = [];
    const who = whoOf(memberId);
    const posts = personPosts(yearPosts, memberId);
    // 많이 쓴 주제는 5개까지만 (대표 문장도). 겹친 사람은 주제 전부로 본다
    const themes = themesOf.get(memberId)!.slice(0, THEMES_MAX);
    const input = personInput({
      who,
      meetings: args.meetings,
      posts,
      themes,
      questionOf: args.questionOf,
    });

    let extract: PersonExtract | null = null;
    const key = await args.sha256(
      JSON.stringify({ PERSON_PROMPT_VERSION, PERSON_MODEL, input }),
    );
    const file = `${args.out}/ai-cache/person-${memberId}.json`;
    try {
      const { result } = await cachedExtract({
        file,
        key,
        read: (f) => Deno.readTextFile(f).catch(() => null),
        write: (f, text) => Deno.writeTextFile(f, text),
        call: async () => {
          if (!args.complete) throw new Error("캐시가 없어요 (--no-ai)");
          const r = await extractPerson(args.complete, input, posts);
          calls += r.calls;
          return { extract: r.result, problems: r.problems };
        },
      });
      extract = result.extract;
      for (const p of result.problems)
        mine.push(`${who}: 세 번 뽑아도 맞지 않아 뺐어요 — ${p}`);
    } catch (err) {
      mine.push(
        `${who}: AI 뽑기를 못 했어요 (한 줄은 원문 첫 문장, 이야기·대표 문장 없음) — ${(err as Error).message}`,
      );
    }

    const stats = args.members.find((m) => m.who === who);
    const texts = posts.map((p) => ({
      month: monthOf(p),
      retroId: p.id,
      text: own(p),
    }));
    const list = frequentWords(
      texts.map((t) => t.text),
      corpus,
    );
    const lines = personLines(posts, extract, args.questionOf);
    for (const l of lines.filter((l) => l.source === "title"))
      mine.push(`${who} ${l.month}월: 본문이 비어 한 줄에 제목을 썼어요`);
    if (records && !records[who]?.length)
      mine.push(`${who}: records.json에 나의 기록이 없어요`);

    const person: YearReviewPerson = {
      year: args.year,
      memberId,
      who,
      first: firstSentence(posts, args.questionOf),
      numbers: {
        posts: posts.length,
        chars: stats?.chars ?? 0,
        months: [...new Set(posts.map(monthOf))].sort((a, b) => a - b),
        meetings: args.meetings,
      },
      standout: standoutNumbers(
        { firsts: stats?.firsts ?? 0, comments: stats?.comments ?? 0 },
        args.meetings,
        args.commentsSince,
      ),
      words: list.length
        ? {
            list,
            sentences: wordSentences(
              texts,
              list.map((w) => w.word),
            ),
          }
        : null,
      themes: personThemeQuotes(posts, themes, extract),
      lines,
      stories: personStories(posts, extract),
      overlap: overlapFor(memberId, all),
      record: records?.[who]?.length ? records[who]! : null,
    };
    return { person, mine };
  };
  for (let i = 0; i < memberIds.length; i += 4)
    for (const r of await Promise.all(memberIds.slice(i, i + 4).map(one))) {
      people.push(r.person);
      warnings.push(...r.mine);
    }
  return { people, warnings, calls };
}

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** 사람별 검토 문서: 장마다 무엇이 나왔는지, 비어 있는 장 */
export function peopleReview(
  people: YearReviewPerson[],
  meta: { generatedAt: string; model: string; warnings: string[] },
): string {
  const chapters = (p: YearReviewPerson) => ({
    "첫 문장": !!p.first,
    "두드러진 숫자": !!(p.standout.firsts || p.standout.comments),
    "자주 쓴 말": !!p.words,
    "많이 쓴 주제": p.themes.length > 0,
    "나의 한 줄들": p.lines.length > 0,
    "이어진 이야기": p.stories.length > 0,
    "나와 겹친 사람": p.overlap.length > 0,
    "나의 기록": !!p.record?.length,
  });
  const names = Object.keys(chapters(people[0]!));
  const md: string[] = [
    `# ${people[0]?.year ?? ""} 체크아웃 사람별 초안 검토`,
    "",
    `만든 시각 ${meta.generatedAt} · 뽑기 모델 ${meta.model} · 경고 ${meta.warnings.length}건`,
    "",
    "고칠 곳은 people.json입니다. `_`로 시작하는 키는 올릴 때 빠집니다. 고친 뒤 `upload.ts --people`로 확인하고 owner가 올립니다.",
    "",
    `| 사람 | ${names.join(" | ")} |`,
    `| --- | ${names.map(() => "---").join(" | ")} |`,
    ...people.map(
      (p) =>
        `| ${p.who} | ${Object.values(chapters(p))
          .map((v) => (v ? "○" : "–"))
          .join(" | ")} |`,
    ),
    "",
  ];
  for (const p of people) {
    const empty = Object.entries(chapters(p))
      .filter(([, v]) => !v)
      .map(([k]) => k);
    md.push(
      `## ${p.who}`,
      "",
      `글 ${p.numbers.posts}편 · ${p.numbers.chars.toLocaleString("ko-KR")}자 · ${p.numbers.months.length}번 / 모임 ${p.numbers.meetings}번 (${p.numbers.months.map((m) => `${m}월`).join(" ")})`,
      `비어 있는 장: ${empty.join(", ") || "없음"}`,
      "",
      `**첫 문장** ${p.first ? `${p.first.month}월 「${cell(p.first.title)}」 “${cell(p.first.text)}”` : "–"}`,
      "",
      `**두드러진 숫자** ${
        [
          p.standout.firsts &&
            `제일 먼저 ${p.standout.firsts.count}번 (모임 ${p.standout.firsts.meetings}번 중)`,
          p.standout.comments &&
            `댓글 ${p.standout.comments.count}개 (${p.standout.comments.since ?? "-"}부터)`,
        ]
          .filter(Boolean)
          .join(" · ") || "–"
      }`,
      "",
      `**자주 쓴 말** ${p.words ? p.words.list.map((w) => `${w.word} ${w.count}번`).join(" · ") : "– (2번 넘게 쓴 말 없음)"}`,
    );
    for (const s of p.words?.sentences ?? [])
      md.push(`- ${s.month}월 [${s.mark}] ${cell(s.text)}`);
    md.push("", "**많이 쓴 주제**", "");
    if (p.themes.length) {
      md.push("| 주제 | 달 | 대표 문장 |", "| --- | --- | --- |");
      for (const t of p.themes)
        md.push(
          `| ${t.title} | ${t.months.map((m) => `${m}월`).join(" ")} | ${t.quote ? `${t.quote.month}월 ${cell(t.quote.text)}` : "–"} |`,
        );
    } else md.push("–");
    md.push(
      "",
      "**나의 한 줄들**",
      "",
      "| 달 | 한 줄 | 출처 |",
      "| --- | --- | --- |",
    );
    for (const l of p.lines)
      md.push(
        `| ${l.month}월 | ${cell(l.text)} | ${{ summary: "요약", original: "원문", title: "제목" }[l.source]} |`,
      );
    md.push("", "**이어진 이야기**", "");
    if (!p.stories.length) md.push("–");
    for (const s of p.stories) {
      md.push(
        `- **${s.title}**: ${s.steps.map((x) => `${x.month}월 ${x.text}`).join(" → ")}`,
        `  - 처음 ${s.from.month}월 “${cell(s.from.text)}”`,
        `  - 끝 ${s.to.month}월 “${cell(s.to.text)}”`,
      );
    }
    md.push(
      "",
      `**나와 겹친 사람** ${p.overlap.length ? "" : "–"}`,
      ...p.overlap.map(
        (o) => `- ${o.theme}: ${o.people.map((x) => x.who).join(", ")}`,
      ),
      "",
      `**나의 기록** ${p.record?.map((r) => `${r.name} — ${r.reason}`).join(" / ") ?? "–"}`,
      "",
    );
  }
  md.push(
    `## 경고 (${meta.warnings.length})`,
    "",
    ...meta.warnings.map((w) => `- ${w}`),
    "",
  );
  return md.join("\n");
}
