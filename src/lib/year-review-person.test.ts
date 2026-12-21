// 사람별 체크아웃 데이터의 합격 기준 (docs/acceptance.md V81~V89, #328)
import { describe, expect, it } from "vitest";
import type { YearReviewSourcePost } from "./year-review";
import {
  LINE_MAX,
  SHORT_POST_MAX,
  STANDOUT_COMMENTS,
  cachedExtract,
  firstSentence,
  linePosts,
  lineMode,
  overlapFor,
  personLines,
  personPosts,
  personProblems,
  personThemes,
  reviewPersonExtract,
  reviewThemeMerge,
  standoutNumbers,
  type PersonExtract,
} from "./year-review-person";

let seq = 0;
function post(p: Partial<YearReviewSourcePost>): YearReviewSourcePost {
  seq += 1;
  return {
    id: `p${seq}`,
    memberId: "m1",
    nickname: "대니",
    title: `글 ${seq}`,
    session: "2026-01",
    createdAt: `2026-01-1${seq % 9}T00:00:00Z`,
    content: "가나다",
    ...p,
  };
}

describe("나의 한 줄들", () => {
  it("V81 같은 달에 글이 둘이면 먼저 올린 글로 한 줄을 만든다", () => {
    const a = post({ session: "2026-03", createdAt: "2026-03-20T00:00:00Z" });
    const b = post({ session: "2026-03", createdAt: "2026-03-10T00:00:00Z" });
    const c = post({ session: "2026-01", createdAt: "2026-01-10T00:00:00Z" });
    expect(linePosts([a, b, c]).map((p) => p.id)).toEqual([c.id, b.id]);
  });

  it("V81 글이 기준 글자 수 이하면 요약하지 않고 원문을 쓴다. 한 줄 안에 들면 글 전체를 그대로", () => {
    expect(lineMode("주말에는 산책하기")).toBe("original");
    expect(lineMode("가".repeat(SHORT_POST_MAX))).toBe("original");
    expect(lineMode("가".repeat(SHORT_POST_MAX + 1))).toBe("summary");
    expect(lineMode("  ")).toBe("title");

    const short = post({
      session: "2026-09",
      content: "주말에는 산책하기",
    });
    const long = post({ session: "2026-10", content: "가".repeat(300) });
    const empty = post({ session: "2026-11", content: "", title: "바쁜 달" });
    const lines = personLines([short, long, empty], {
      lines: [
        { month: 9, line: "AI가 고친 문장" },
        { month: 10, line: "새 키보드를 들였다" },
      ],
      stories: [],
      themes: [],
    });
    expect(lines).toEqual([
      {
        month: 9,
        retroId: short.id,
        text: "주말에는 산책하기",
        source: "original",
      },
      {
        month: 10,
        retroId: long.id,
        text: "새 키보드를 들였다",
        source: "summary",
      },
      { month: 11, retroId: empty.id, text: "바쁜 달", source: "title" },
    ]);
  });

  it("V81 원문 달의 한 줄은 본문이나 제목의 연속된 부분이면 된다", () => {
    const short = post({
      session: "2026-11",
      title: "봄은 짧고, 할 일은 길다",
      content: `${"왜 봄은 이렇게 빨리 지나갈까요".repeat(2)}?`,
    });
    const ok = reviewPersonExtract(
      {
        lines: [{ month: 11, line: "봄은 짧고, 할 일은 길다" }],
        stories: [],
        themes: [],
      },
      { posts: [short], themes: [] },
    );
    expect(ok.problems).toEqual([]);
    expect(personLines([short], ok.kept)[0]).toMatchObject({
      text: "봄은 짧고, 할 일은 길다",
      source: "original",
    });
  });

  it("V81 한 줄이 상한을 넘거나, 원문 달인데 원문에 없는 한 줄이면 문제로 알리고 뺀다", () => {
    const long = post({ session: "2026-02", content: "나".repeat(300) });
    const shortText = `${"다".repeat(LINE_MAX)} 라마바 사아자`;
    const short = post({ session: "2026-03", content: shortText });
    const { problems, kept } = reviewPersonExtract(
      {
        lines: [
          { month: 2, line: "가".repeat(LINE_MAX + 1) },
          { month: 3, line: "원문에 없는 말" },
        ],
        stories: [],
        themes: [],
      },
      { posts: [long, short], themes: [] },
    );
    expect(problems).toHaveLength(2);
    expect(kept.lines).toEqual([]);
  });
});

describe("이어진 이야기", () => {
  const jan = post({
    session: "2026-01",
    content: "운동을 주 3회 하기로 했다.",
  });
  const apr = post({
    session: "2026-04",
    content: "이번 달 10km를 완주했다.",
  });
  const story = {
    title: "운동",
    steps: [
      { month: 1, text: "주 3회 시작" },
      { month: 4, text: "10km 완주" },
    ],
    from: { month: 1, sentence: "운동을 주 3회 하기로 했다." },
    to: { month: 4, sentence: "이번 달 10km를 완주했다." },
  };
  const extract = (stories: PersonExtract["stories"]) => ({
    lines: [],
    stories,
    themes: [],
  });

  it("V82 다른 달로 이어진 일을 2개까지, 처음·끝 문장은 그 달 글의 원문 한 쌍이다", () => {
    const ok = reviewPersonExtract(extract([story]), {
      posts: [jan, apr],
      themes: [],
    });
    expect(ok.problems).toEqual([]);
    expect(ok.kept.stories).toEqual([story]);

    const three = reviewPersonExtract(extract([story, story, story]), {
      posts: [jan, apr],
      themes: [],
    });
    expect(three.kept.stories).toHaveLength(2);
    expect(three.problems.length).toBeGreaterThan(0);
  });

  it("V82 한 달에만 나오거나, 글을 안 쓴 달이 있거나, 문장이 원문에 없으면 뺀다", () => {
    const oneMonth = {
      ...story,
      steps: [story.steps[0]!, { month: 1, text: "또" }],
    };
    const noPost = {
      ...story,
      steps: [story.steps[0]!, { month: 6, text: "달리기" }],
    };
    const madeUp = {
      ...story,
      to: { month: 4, sentence: "달리기를 그만뒀다." },
    };
    const { kept, problems } = reviewPersonExtract(
      extract([oneMonth, noPost, madeUp]),
      { posts: [jan, apr], themes: [] },
    );
    expect(kept.stories).toEqual([]);
    expect(problems).toHaveLength(3);
  });
});

describe("많이 쓴 주제와 나와 겹친 사람", () => {
  it("V83 주제마다 그 사람이 쓴 달 목록. 달이 많은 주제부터", () => {
    expect(
      personThemes([
        { month: 1, themes: ["키보드"] },
        { month: 3, themes: ["AI와 같이 일하기", "키보드"] },
        { month: 3, themes: ["키보드"] },
        { month: 5, themes: ["AI와 같이 일하기"] },
        { month: 7, themes: ["키보드"] },
      ]),
    ).toEqual([
      { title: "키보드", months: [1, 3, 7] },
      { title: "AI와 같이 일하기", months: [3, 5] },
    ]);
  });

  it("V83 같은 관심사를 가리키는 이름은 한 이름으로 묶여 달이 합쳐진다. 빠진 이름·모르는 이름·너무 긴 이름은 알리고 제 이름을 쓴다", () => {
    const names = ["독서", "꾸준히 책 읽기", "키보드", "폰 덜 보기"];
    const { problems, rename } = reviewThemeMerge(names, [
      { name: "독서", theme: "책 읽기" },
      { name: "꾸준히 책 읽기", theme: "책 읽기" },
      { name: "키보드", theme: "키보드" },
      { name: "모르는 이름", theme: "책 읽기" },
    ]);
    expect(problems).toHaveLength(2);
    expect(rename("독서")).toBe("책 읽기");
    expect(rename("폰 덜 보기")).toBe("폰 덜 보기");
    expect(
      personThemes(
        [
          { month: 1, themes: ["독서"] },
          { month: 2, themes: ["꾸준히 책 읽기", "독서"] },
          { month: 4, themes: ["꾸준히 책 읽기"] },
        ],
        rename,
      ),
    ).toEqual([{ title: "책 읽기", months: [1, 2, 4] }]);
    const long = reviewThemeMerge(
      ["독서"],
      [{ name: "독서", theme: "가".repeat(20) }],
    );
    expect(long.problems).toHaveLength(1);
    expect(long.rename("독서")).toBe("독서");
  });

  it("V83 대표 문장은 그 주제의 달 글에 있는 원문이어야 한다", () => {
    const p = post({
      session: "2026-03",
      content: "새 키보드를 하나 더 들였다.",
    });
    const { kept, problems } = reviewPersonExtract(
      {
        lines: [],
        stories: [],
        themes: [
          {
            theme: "키보드",
            month: 3,
            sentence: "새 키보드를 하나 더 들였다.",
          },
          { theme: "AI와 같이 일하기", month: 3, sentence: "AI를 썼다." },
          {
            theme: "없는 주제",
            month: 3,
            sentence: "새 키보드를 하나 더 들였다.",
          },
        ],
      },
      {
        posts: [p],
        themes: [
          { title: "키보드", months: [3] },
          { title: "AI와 같이 일하기", months: [3] },
        ],
      },
    );
    expect(kept.themes.map((t) => t.theme)).toEqual(["키보드"]);
    expect(problems).toHaveLength(2);
  });

  it("V84 주제마다 같은 주제를 쓴 다른 멤버를 모두 담는다 (나는 빼고, 겹친 사람이 많은 주제부터)", () => {
    const all = [
      {
        memberId: "m1",
        who: "대니",
        themes: ["키보드", "AI와 같이 일하기", "커피"],
      },
      { memberId: "m2", who: "벨라", themes: ["AI와 같이 일하기"] },
      {
        memberId: "m3",
        who: "아이리스",
        themes: ["키보드", "AI와 같이 일하기"],
      },
      { memberId: "m4", who: "두도", themes: ["AI와 같이 일하기"] },
    ];
    expect(overlapFor("m1", all)).toEqual([
      {
        theme: "AI와 같이 일하기",
        people: [
          { memberId: "m2", who: "벨라" },
          { memberId: "m3", who: "아이리스" },
          { memberId: "m4", who: "두도" },
        ],
      },
      { theme: "키보드", people: [{ memberId: "m3", who: "아이리스" }] },
    ]);
  });
});

describe("두드러진 숫자와 첫 문장", () => {
  it("V85 제일 먼저 올린 횟수는 모임 수의 3분의 1 이상일 때만, 댓글은 기준 개수 이상일 때만 값이 있다", () => {
    expect(
      standoutNumbers(
        { firsts: 4, comments: STANDOUT_COMMENTS },
        11,
        "2026-08",
      ),
    ).toEqual({
      firsts: { count: 4, meetings: 11 },
      comments: { count: STANDOUT_COMMENTS, since: "2026-08" },
    });
    expect(
      standoutNumbers(
        { firsts: 3, comments: STANDOUT_COMMENTS - 1 },
        11,
        "2026-08",
      ),
    ).toEqual({
      firsts: null,
      comments: null,
    });
    expect(standoutNumbers({ firsts: 0, comments: 0 }, 0, null)).toEqual({
      firsts: null,
      comments: null,
    });
  });

  it("V86 그해 첫 글의 첫 줄. 소제목·사진·공통 질문 줄·8자 안 되는 머리말 줄은 건너뛴다", () => {
    const first = post({
      session: "2026-01",
      createdAt: "2026-01-05T00:00:00Z",
      title: "작은 규칙",
      content:
        "# 1월 회고\n\n![](https://example.invalid/a.png)\n\n올해 가장 기대되는 것은?\n\n**근황**\n\n**매년** 1월 회고에 적는 다짐.\n둘째 줄",
    });
    const later = post({
      session: "2026-01",
      createdAt: "2026-01-09T00:00:00Z",
    });
    expect(
      firstSentence([later, first], (m) =>
        m === 1 ? "올해 가장 기대되는 것은?" : null,
      ),
    ).toEqual({
      month: 1,
      retroId: first.id,
      title: "작은 규칙",
      text: "매년 1월 회고에 적는 다짐.",
    });
    expect(firstSentence([], () => null)).toBeNull();
  });

  it("V86 그해 첫 글은 모임 달이 가장 이른 글이다 (2월 글을 1월 글보다 먼저 올렸어도 1월 글)", () => {
    const feb = post({
      session: "2026-02",
      createdAt: "2026-02-01T00:00:00Z",
      content: "2월에는 저런 이야기를 썼다.",
    });
    const jan = post({
      session: "2026-01",
      createdAt: "2026-03-01T00:00:00Z",
      content: "1월에는 이런 이야기를 썼다.",
    });
    expect(firstSentence([feb, jan])?.retroId).toBe(jan.id);
  });
});

describe("모으기·검사·캐시", () => {
  it("V87 공지글과 제외 목록의 글(같은 글 두 번 올림)은 빠지고, 모임 달 순서(같은 달이면 올린 순서)로 놓인다", () => {
    const notice = post({ title: "<임시 공지글> 디스코드" });
    const dup = post({});
    const late = post({ createdAt: "2026-02-01T00:00:00Z" });
    const early = post({ createdAt: "2026-01-01T00:00:00Z" });
    const other = post({ memberId: "m2" });
    expect(
      personPosts([notice, dup, late, early, other], "m1", [dup.id]).map(
        (p) => p.id,
      ),
    ).toEqual([early.id, late.id]);
  });

  it("V88 같은 키면 AI를 다시 부르지 않고 같은 결과를 돌려주고, 키가 바뀌면 다시 부른다", async () => {
    const store = new Map<string, string>();
    let calls = 0;
    const io = {
      read: async (file: string) => store.get(file) ?? null,
      write: async (file: string, text: string) => void store.set(file, text),
      call: async () => ({ n: ++calls }),
    };
    const a = await cachedExtract({ ...io, file: "f", key: "k1" });
    const b = await cachedExtract({ ...io, file: "f", key: "k1" });
    expect(a).toEqual({ result: { n: 1 }, cached: false });
    expect(b).toEqual({ result: { n: 1 }, cached: true });
    const c = await cachedExtract({ ...io, file: "f", key: "k2" });
    expect(c).toEqual({ result: { n: 2 }, cached: false });
  });

  it("V89 올리기 전 검사: 해·멤버·글 id가 맞지 않거나 나의 기록이 없으면 올리지 않는다", () => {
    const person = {
      year: 2026,
      memberId: "m1",
      who: "대니",
      first: { month: 1, retroId: "r1", title: "t", text: "첫 줄" },
      numbers: { posts: 1, chars: 3, months: [1], meetings: 11 },
      standout: { firsts: null, comments: null },
      words: null,
      themes: [],
      lines: [
        { month: 1, retroId: "r1", text: "한 줄", source: "summary" as const },
      ],
      stories: [],
      overlap: [],
      record: [{ name: "빈칸 없는 달력", reason: "열 번 썼다" }],
    };
    const ctx = {
      year: 2026,
      memberIds: new Set(["m1"]),
      retroIds: new Set(["r1"]),
    };
    expect(personProblems(person, ctx)).toEqual([]);
    expect(personProblems({ ...person, year: 2025 }, ctx)).toHaveLength(1);
    expect(personProblems({ ...person, memberId: "m9" }, ctx)).toHaveLength(1);
    expect(
      personProblems(
        { ...person, lines: [{ ...person.lines[0]!, retroId: "r9" }] },
        ctx,
      ),
    ).toHaveLength(1);
    expect(personProblems({ ...person, record: null }, ctx)).toHaveLength(1);
  });
});
