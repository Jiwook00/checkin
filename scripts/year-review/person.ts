// 사람별 체크아웃: 한 사람의 그해 글 전체를 한 번에 읽혀 한 줄들·이어진 이야기·주제 대표 문장을 뽑는다 (Deno 2.x, #328)
//
// 글 한 편씩 뽑는 extract.ts와 달리, 달을 건너 이어진 일은 글 전체를 같이 봐야 보인다.
// 결과는 src/lib/year-review-person.ts의 reviewPersonExtract가 검사하고, 어긋나면 이유를 붙여 두 번까지 다시 뽑는다.
// 자주 쓴 말·숫자·겹친 사람은 AI를 부르지 않고 코드로 만든다.

import type { YearReviewSourcePost } from "../../src/lib/year-review.ts";
import {
  LINE_MAX,
  LINE_TARGET,
  STORIES_MAX,
  STORY_STEP_MAX,
  STORY_TITLE_MAX,
  THEME_NAME_MAX,
  linePosts,
  lineMode,
  ownText,
  reviewPersonExtract,
  reviewThemeMerge,
  type PersonExtract,
} from "../../src/lib/year-review-person.ts";
import { QUOTE_MAX } from "../../src/lib/year-review-words.ts";
import { EXTRACT_MODEL, SEED_THEMES, type Complete } from "./extract.ts";

// 프롬프트·스키마를 바꾸면 올린다. 캐시 키에 들어가서 다음 실행에 모든 사람을 다시 뽑는다
export const PERSON_PROMPT_VERSION = 2;
export { EXTRACT_MODEL as PERSON_MODEL };

const str = { type: "string" };
const int = { type: "integer" };
const obj = (props: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(props),
  properties: props,
});
const sentence = obj({ month: int, sentence: str });

const SCHEMA = obj({
  lines: { type: "array", items: obj({ month: int, line: str }) },
  stories: {
    type: "array",
    items: obj({
      title: str,
      steps: { type: "array", items: obj({ month: int, text: str }) },
      from: sentence,
      to: sentence,
    }),
  },
  themes: {
    type: "array",
    items: obj({ theme: str, month: int, sentence: str }),
  },
});

const SYSTEM = `너는 개발자 월간 회고 모임의 연말 결산 "체크아웃"을 만드는 편집자다. 한 멤버가 올해 쓴 회고 글 전체를 달 순서로 읽고, 그 사람의 체크아웃 장에 들어갈 재료를 뽑는다. 화면에는 한 장에 한 줄씩만 나오고, 본인이 읽는다.

공통 규칙
- 글에 있는 사실만 쓴다. 평가·덕담·추측("멋진 한 해", "성장한", "열정적인")을 더하지 않는다.
- 글쓴이 자신의 일만. 글 앞에 옮겨 적은 공통 질문, 남의 말 인용, 링크 제목은 그 사람의 문장이 아니다.
- sentence 칸은 원문에서 그대로 복사한 연속된 한 문장이다. 고치거나 줄이거나 두 문장을 이어 붙이지 않는다. 마크다운 기호(**, #, -, > 등)는 빼도 된다. ${QUOTE_MAX}자 안쪽.
- 게임·앱·책·가게·사람 이름은 글에 나온 그대로 쓴다.

1. lines (나의 한 줄들): 아래 "한 줄이 필요한 달"마다 한 줄.
   - 그달 글의 중심이 된 일 하나를 공백 포함 ${LINE_TARGET}자 안팎(최대 ${LINE_MAX}자)으로 쓴다. 명사로 끝내거나 "~했다", "~를 들였다" 같은 짧은 서술로.
   - 그달에만 있는 구체적인 것(이름·숫자·사건)을 담는다. "바쁜 한 달", "여러 일이 있었다", "회고를 썼다" 같은 말은 쓰지 않는다.
   - 열한 달을 이어 읽었을 때 그 사람의 한 해가 보이게, 달마다 다른 일을 고른다.
   - 글쓴이의 말투와 낱말을 살린다. 글에 없는 말로 바꿔 쓰지 않는다.
   - [원문]이 붙은 달은 짧은 글이라 요약하지 않는다. 그 글의 본문이나 제목에서 ${LINE_MAX}자 이하의 연속된 부분을 그대로 골라 line에 쓴다. 문장 중간에서 끊기는 조각보다 그것만으로 뜻이 서는 부분을 고르고, 공통 질문 문장은 고르지 않는다.
2. stories (이어진 이야기): 서로 다른 달의 글에 이어서 나오는 같은 일. 0~${STORIES_MAX}개.
   - 같은 대상(같은 프로젝트·습관·책·게임·이사·이직·몸 상태 등)이 두 달 이상의 글에 나오고, 그 사이에 변화(시작→진행→결과, 계획→실행, 걱정→해결)가 보여야 한다.
   - 같은 주제를 따로따로 쓴 것(3월엔 이 맛집, 9월엔 다른 맛집)이나 매달 반복되는 일상(매달 쓴 회고 형식)은 이어진 이야기가 아니다.
   - 확실한 것만. 없으면 빈 배열로 둔다. 억지로 채우지 않는다.
   - title: 그 일의 이름 (${STORY_TITLE_MAX}자 안쪽, 예: "운동", "이사", "드래곤 라자").
   - steps: 그 일이 나온 달마다 하나, 달 순서대로. text는 그달 그 일이 어땠는지 (${STORY_STEP_MAX}자 안쪽, 예: "1세트만이라도", "달리기 50km", "마지막 권을 덮었다").
   - from / to: 첫 단계 달과 마지막 단계 달의 글에서, 그 일을 가장 잘 보여 주는 원문 한 문장(40자 안팎이 좋다). 두 문장만 나란히 놓아도 "그때 그랬던 일이 이렇게 됐다"가 읽히게 고른다.
   - 이야기가 둘이면 서로 다른 일이어야 한다. 시작과 끝의 차이가 분명한 것, 단계가 많은 것을 먼저 놓는다.
3. themes (많이 쓴 주제): 아래 "주제"마다 하나. 그 주제가 나온 달의 글 중에서 그 주제를 가장 잘 보여 주는 원문 한 문장과 그 달.
   - 그 사람다운 구체적인 문장을 고른다. 주제 이름을 되풀이하는 일반적인 문장보다 장면이 보이는 문장이 좋다.
   - 화면에 주제 이름 아래 한 줄로 놓인다. 40자 안팎의 짧은 문장을 먼저 찾는다.`;

export interface PersonInput {
  who: string;
  meetings: number;
  posts: {
    month: number;
    title: string;
    question: string | null;
    // [원문] 표시가 붙는 짧은 글인가
    original: boolean;
    // 한 줄이 필요한 달인가 (같은 달 두 번째 글이면 false)
    needsLine: boolean;
    text: string;
  }[];
  themes: { title: string; months: number[] }[];
}

/** 사람의 글을 AI 입력으로 만든다. 캐시 키도 이 값으로 만든다 */
export function personInput(args: {
  who: string;
  meetings: number;
  posts: YearReviewSourcePost[];
  themes: { title: string; months: number[] }[];
  questionOf: (month: number) => string | null;
}): PersonInput {
  const lineIds = new Set(linePosts(args.posts).map((p) => p.id));
  return {
    who: args.who,
    meetings: args.meetings,
    posts: args.posts.map((p) => {
      const month = Number(p.session.slice(5, 7));
      const question = args.questionOf(month);
      const own = ownText(p.content, question);
      const mode = lineMode(own);
      return {
        month,
        title: p.title,
        question,
        original: mode === "original",
        needsLine:
          lineIds.has(p.id) &&
          (mode === "summary" ||
            (mode === "original" &&
              [...own.replace(/\s+/g, " ").trim()].length > LINE_MAX)),
        // 공통 질문 줄도 AI가 알아볼 수 있게 본문은 그대로 넣는다 (사진 주소는 뺀다)
        text: own ? ownText(p.content) : "",
      };
    }),
    themes: args.themes,
  };
}

function userMessage(input: PersonInput, problems: string[]): string {
  const need = input.posts.filter((p) => p.needsLine);
  const lines = [
    `글쓴이: ${input.who}`,
    `올해 모임 ${input.meetings}번 중 ${new Set(input.posts.map((p) => p.month)).size}번 글을 썼다.`,
    `한 줄이 필요한 달: ${need.length ? need.map((p) => `${p.month}월${p.original ? "[원문]" : ""}`).join(", ") : "(없음, lines는 빈 배열)"}`,
    `주제: ${input.themes.length ? input.themes.map((t) => `${t.title} (${t.months.map((m) => `${m}월`).join("·")})`).join(" / ") : "(없음, themes는 빈 배열)"}`,
  ];
  if (problems.length)
    lines.push(
      "",
      "앞선 결과에 아래 문제가 있었다. 이 부분을 고쳐 전체를 다시 낸다. 원문 문장은 한 문단 안의 연속된 부분을 그대로 복사한다:",
      ...problems.map((p) => `- ${p}`),
    );
  const body = input.posts
    .map(
      (p) =>
        `<글 달="${p.month}월" 제목="${p.title.replace(/"/g, "'")}"${p.question ? ` 공통질문="${p.question.replace(/"/g, "'")}"` : ""}>\n${p.text || "(본문 없음)"}\n</글>`,
    )
    .join("\n\n");
  return `${lines.join("\n")}\n\n${body}`;
}

/**
 * 한 사람을 뽑는다. 규칙에 어긋나면 이유를 알려 두 번까지 다시 뽑고, 그래도 어긋난 항목은 빼고 problems로 돌려준다.
 */
export async function extractPerson(
  complete: Complete,
  input: PersonInput,
  posts: YearReviewSourcePost[],
): Promise<{ result: PersonExtract; problems: string[]; calls: number }> {
  const ctx = {
    posts,
    themes: input.themes,
    questionOf: (m: number) =>
      input.posts.find((p) => p.month === m)?.question ?? null,
  };
  let problems: string[] = [];
  let best: { kept: PersonExtract; problems: string[] } | null = null;
  let calls = 0;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const raw = (await complete(
      SYSTEM,
      userMessage(input, problems),
      SCHEMA,
    )) as PersonExtract;
    calls += 1;
    const reviewed = reviewPersonExtract(raw, ctx);
    if (!best || reviewed.problems.length < best.problems.length)
      best = reviewed;
    problems = reviewed.problems;
    if (!problems.length) break;
  }
  return { result: best!.kept, problems: best!.problems, calls };
}

// --- 주제 이름 묶기 -----------------------------------------------------------------------
//
// 글마다 따로 뽑은 주제는 같은 관심사에 다른 이름이 붙는다("독서"·"꾸준히 책 읽기"·"책 읽는 해").
// 모임 전체 이름 목록을 한 번에 넣어 묶는다. 사람마다 묶으면 사람 사이 이름이 어긋나 "나와 겹친 사람"이 끊긴다.

export const THEME_MERGE_VERSION = 1;

const MERGE_SCHEMA = obj({
  names: { type: "array", items: obj({ name: str, theme: str }) },
});

const MERGE_SYSTEM = `너는 개발자 월간 회고 모임의 연말 결산 "체크아웃"을 만드는 편집자다. 회고 글마다 따로 붙인 관심사(주제) 이름 목록을 받는다. 같은 관심사를 가리키는 이름을 하나의 이름으로 묶는다. 묶은 이름은 사람마다 "많이 쓴 주제"와 "나와 겹친 사람"(같은 주제를 쓴 다른 멤버)에 쓰인다.

규칙
- 같은 대상·같은 활동이면 묶는다 (예: "독서", "꾸준히 책 읽기", "책 읽는 해"는 하나).
- 좁은 이름이 넓은 이름의 한 경우일 때만 넓은 쪽으로 묶는다. 다른 활동이면 묶지 않는다 (예: "키보드"와 "퇴근 후에도 만든다"는 따로).
- 너무 넓게 묶지 않는다. "일", "취미", "생활" 같은 이름으로 모으지 않는다.
- 묶은 이름(theme)은 아래 기준 이름 중 맞는 것이 있으면 그것을, 없으면 묶인 이름 중 가장 자연스러운 것을 쓴다. 새 말을 지어내지 않는다. ${THEME_NAME_MAX}자 안쪽.
  기준 이름: ${SEED_THEMES.join(", ")}
- 묶을 것이 없는 이름은 자기 이름 그대로 둔다.
- 받은 이름을 빠짐없이 한 번씩, 받은 글자 그대로 name에 쓴다.`;

export interface ThemeMergeInput {
  names: { name: string; posts: number; people: string[]; samples: string[] }[];
}

/** 주제 이름을 묶는다. 어긋나면 두 번까지 다시 묻고, 그래도 어긋난 이름은 제 이름을 쓴다 */
export async function mergeThemeNames(
  complete: Complete,
  input: ThemeMergeInput,
): Promise<{ names: { name: string; theme: string }[]; problems: string[] }> {
  const names = input.names.map((n) => n.name);
  const list = input.names
    .map(
      (n) =>
        `- ${n.name} (글 ${n.posts}편 · ${n.people.join(", ")})${n.samples.length ? `: ${n.samples.map((x) => `"${x}"`).join(" / ")}` : ""}`,
    )
    .join("\n");
  let problems: string[] = [];
  let best: {
    names: { name: string; theme: string }[];
    problems: string[];
  } | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const fix = problems.length
      ? `\n\n앞선 결과의 문제를 고쳐 전체를 다시 낸다:\n${problems.map((p) => `- ${p}`).join("\n")}`
      : "";
    const raw = (await complete(
      MERGE_SYSTEM,
      `주제 이름 ${names.length}개 (괄호는 그 이름이 붙은 글 수와 사람, 뒤는 그 글의 발췌):\n${list}${fix}`,
      MERGE_SCHEMA,
    )) as { names: { name: string; theme: string }[] };
    problems = reviewThemeMerge(names, raw.names).problems;
    if (!best || problems.length < best.problems.length)
      best = { names: raw.names, problems };
    if (!problems.length) break;
  }
  return best!;
}
