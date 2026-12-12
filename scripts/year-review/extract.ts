// 연말 결산 코너 내용을 글 한 편씩 AI로 뽑는다 (Deno 2.x, #309)
//
// 단어 검색으로 뽑지 않는다. 시안 때 "AI"를 단어로 셌더니 게임 속 적 AI가 섞였다. 글 전체를 읽혀 뽑고, 사람이 draft를 고친다.
// 발췌는 원문 그대로여야 한다. build.ts가 원문에서 찾아 보고 못 찾으면 경고로 남긴다.

export const EXTRACT_MODEL = "claude-opus-5-5";
// 프롬프트·스키마를 바꾸면 올린다. 캐시 키에 들어가서 다음 실행에 모든 글을 다시 뽑는다
export const PROMPT_VERSION = 1;

export const SHELF_KEYS = [
  "game",
  "homecook",
  "restaurant",
  "music",
  "made",
  "bought",
] as const;
export type ShelfKey = (typeof SHELF_KEYS)[number];

// 시안에서 고른 교집합 주제. AI는 여기서 고르고, 맞는 게 없으면 새 이름을 붙인다
export const SEED_THEMES = [
  "AI와 같이 일하기",
  "일터가 바뀐 해",
  "내 집 찾기",
  "퇴근 후에도 만든다",
  "꾸준히 몸 쓰기",
  "겨울엔 바다 음식",
  "키보드",
  "한 잔의 취향",
];

export interface Excerpted {
  excerpt: string;
  images: string[];
}

export interface PostExtract {
  shelf: (Excerpted & { category: ShelfKey; name: string; meta: string })[];
  answer: (Excerpted & { answer: string; note: string }) | null;
  topics: (Excerpted & { theme: string })[];
  resolutions: (Excerpted & { text: string })[];
  followups: (Excerpted & { text: string })[];
}

export interface ExtractInput {
  who: string;
  month: number;
  title: string;
  question: string | null;
  // 이 사람의 1월 다짐 (1월 글이면 빈 배열)
  janResolutions: string[];
  // 앞선 시도의 발췌가 원문에 그대로 없었으면, 그 발췌들 (다시 뽑을 때만)
  badExcerpts?: string[];
  // 사진이 `![](주소)` 줄로 남은 본문
  text: string;
}

const str = { type: "string" };
const images = { type: "array", items: str };
const obj = (props: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(props),
  properties: props,
});

const SCHEMA = obj({
  shelf: {
    type: "array",
    items: obj({
      category: { type: "string", enum: SHELF_KEYS },
      name: str,
      meta: str,
      excerpt: str,
      images,
    }),
  },
  answer: obj({
    found: { type: "boolean" },
    answer: str,
    note: str,
    excerpt: str,
    images,
  }),
  topics: { type: "array", items: obj({ theme: str, excerpt: str, images }) },
  resolutions: {
    type: "array",
    items: obj({ text: str, excerpt: str, images }),
  },
  followups: { type: "array", items: obj({ text: str, excerpt: str, images }) },
});

const SYSTEM = `너는 개발자 월간 회고 모임의 연말 결산 "2026 체크아웃"을 만드는 편집자다. 회고 글 한 편을 읽고, 결산 화면의 코너에 들어갈 재료를 뽑는다.

규칙
- excerpt는 원문에서 그대로 복사한 연속된 1~3문장이다. 고치거나 요약하거나 이어 붙이지 않는다. 마크다운 기호(**, #, - 등)는 빼도 된다.
- images는 그 excerpt가 있는 부분(같은 소제목 아래, 바로 앞뒤)에 있는 사진 주소만, 원문의 \`![](주소)\`에서 그대로 복사한다. 없으면 빈 배열.
- 확실한 것만 뽑는다. 애매하면 뺀다. 없는 코너는 빈 배열(answer는 found=false)로 둔다.

코너
1. shelf (올해의 ○○ 서랍): 글쓴이가 직접 한 것만.
   - game: 플레이한 게임 (게임 속 적 AI·게임 개발 업무는 아님)
   - homecook: 직접 만든 요리
   - restaurant: 다녀온 식당·술집 (가게 이름이 있어야 함)
   - music: 추천한 노래·앨범 ("곡명 – 아티스트")
   - made: 업무 밖에서 직접 만든 앱·도구·물건 (계획만 있으면 meta에 "계획")
   - bought: 사서 만족한 물건·서비스
   name은 대상 이름, meta는 12자 안쪽의 짧은 한마디(예: "최단기간 100시간", "국수+생선까스 5,500원").
2. answer: 이번 달 공통 질문이 주어지면, 그 질문에 대한 글쓴이의 답. answer는 15자 안쪽의 답, note는 20자 안쪽의 한마디.
3. topics (우리의 교집합): 이 글이 다루는 한 해의 큰 관심사. 아래 주제 중 맞는 것을 고르고, 맞는 게 없지만 다른 멤버도 겪었을 법한 큰 주제면 새 이름(10자 안쪽)을 붙인다. 지나가듯 한 번 언급한 것은 넣지 않는다.
   주제: ${SEED_THEMES.join(", ")}
   - "AI와 같이 일하기"는 일하거나 공부할 때 AI 도구(Claude, Cursor, ChatGPT 등)를 쓴 이야기만. 게임 속 AI는 아니다.
4. resolutions: 1월 글일 때만, 올해의 다짐·목표. text는 25자 안쪽.
5. followups: 1월 다짐이 주어지면, 이 글에서 그 다짐이 어떻게 되었는지(지켰다, 바뀌었다, 포기했다, 이뤘다). text는 25자 안쪽.`;

function userMessage(input: ExtractInput): string {
  const lines = [
    `글쓴이: ${input.who}`,
    `모임 달: ${input.month}월`,
    `제목: ${input.title}`,
  ];
  lines.push(`이번 달 공통 질문: ${input.question ?? "(없음)"}`);
  if (input.month === 1) lines.push("1월 글이다. resolutions를 뽑는다.");
  else if (input.janResolutions.length) {
    lines.push(`이 사람의 1월 다짐: ${input.janResolutions.join(" / ")}`);
  } else lines.push("이 사람의 1월 다짐: (없음, followups는 빈 배열)");
  if (input.badExcerpts?.length) {
    lines.push(
      `앞선 시도의 아래 발췌는 원문에 그대로 없었다. 문단을 이어 붙이거나 앞의 기호(->, - 등)를 빼지 말고, 원문의 한 문단 안에서 연속된 부분을 그대로 복사한다: ${input.badExcerpts.map((e) => `"${e}"`).join(", ")}`,
    );
  }
  return `${lines.join("\n")}\n\n<본문>\n${input.text}\n</본문>`;
}

interface RawAnswer extends Excerpted {
  found: boolean;
  answer: string;
  note: string;
}

/** system·user·스키마를 받아 스키마에 맞는 객체를 돌려준다 */
export type Complete = (
  system: string,
  user: string,
  schema: object,
) => Promise<unknown>;

/** Anthropic API (ANTHROPIC_API_KEY) */
export function apiComplete(apiKey: string): Complete {
  return async (system, user, schema) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: EXTRACT_MODEL,
        max_tokens: 16000,
        output_config: {
          effort: "high",
          format: { type: "json_schema", schema },
        },
        system,
        messages: [{ role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(300_000),
    });
    const body = await res.json();
    if (!res.ok)
      throw new Error(`Claude ${res.status}: ${body?.error?.message ?? "?"}`);
    if (body.stop_reason !== "end_turn")
      throw new Error(`Claude stop_reason=${body.stop_reason}`);
    return JSON.parse(
      body.content?.find((b: { type: string }) => b.type === "text")?.text,
    );
  };
}

/** Claude Code 구독 (`claude -p`). scripts/eval/llm.ts의 claude-cli와 같은 방식이고, 추출이라 effort만 높인다 */
export function cliComplete(): Complete {
  const env = Deno.env.toObject();
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  return async (system, user, schema) => {
    const cwd = await Deno.makeTempDir({ prefix: "year-review-" });
    const child = new Deno.Command("claude", {
      args: [
        "-p",
        "--safe-mode",
        "--model",
        EXTRACT_MODEL,
        "--system-prompt",
        system,
        "--tools",
        "",
        "--no-session-persistence",
        "--effort",
        "high",
        "--output-format",
        "json",
        "--json-schema",
        JSON.stringify(schema),
      ],
      cwd,
      env: { ...env, CLAUDE_CODE_MAX_OUTPUT_TOKENS: "16000" },
      clearEnv: true,
      stdin: "piped",
      stdout: "piped",
      stderr: "piped",
      signal: AbortSignal.timeout(600_000),
    }).spawn();
    const writer = child.stdin.getWriter();
    await writer.write(new TextEncoder().encode(user));
    await writer.close();
    const out = await child.output();
    const stdout = new TextDecoder().decode(out.stdout);
    const body = JSON.parse(stdout || "{}");
    if (body.is_error || body.structured_output === undefined) {
      throw new Error(
        `claude -p ${out.code}: ${(body.result ?? new TextDecoder().decode(out.stderr)).slice(0, 160)}`,
      );
    }
    return body.structured_output;
  };
}

/** 결과의 모든 발췌 (검사용) */
export function allExcerpts(r: PostExtract): string[] {
  return [
    ...r.shelf,
    ...(r.answer ? [r.answer] : []),
    ...r.topics,
    ...r.resolutions,
    ...r.followups,
  ].map((x) => x.excerpt);
}

export async function extractPost(
  complete: Complete,
  input: ExtractInput,
): Promise<PostExtract> {
  const raw = (await complete(SYSTEM, userMessage(input), SCHEMA)) as Omit<
    PostExtract,
    "answer"
  > & {
    answer: RawAnswer;
  };
  const { found, ...answer } = raw.answer;
  return { ...raw, answer: found ? answer : null };
}
