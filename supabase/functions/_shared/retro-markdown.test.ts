import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { toMarkdown } from "./retro-markdown.ts";

const text = (value: string, ...marks: { type: string; attrs?: object }[]) => ({
  type: "text",
  text: value,
  marks,
});
const paragraph = (...content: object[]) => ({ type: "paragraph", content });
const listItem = (...content: object[]) => ({ type: "listItem", content });
const doc = (...content: object[]) => JSON.stringify({ type: "doc", content });

Deno.test("#343 가져온 URL 글 스냅샷: 바깥 공백만 정리한다", () => {
  const markdown =
    "# 11월 회고\n\n새 도구를 써 봤다.\n\n- [자료](https://example.com/note)\n- 다음 달에 다시 보기";
  assertEquals(toMarkdown(`\n ${markdown}\n\n`), markdown);
  assertEquals(toMarkdown(" \n "), "");
});

Deno.test(
  "#343 직접 쓴 회고 스냅샷: 제목·문단·표시·인용·코드를 변환한다",
  () => {
    const written = doc(
      { type: "heading", attrs: { level: 1 }, content: [text("가을 회고")] },
      { type: "heading", attrs: { level: 2 }, content: [text("배운 것")] },
      paragraph(
        text("작게", { type: "bold" }),
        text(" 시작하고 "),
        text("매일", { type: "italic" }),
        text(" 적었다."),
        { type: "hardBreak" },
        text("나중에", { type: "strike" }),
        text(" 대신 "),
        text("run(`오늘`)", { type: "code" }),
      ),
      {
        type: "blockquote",
        content: [
          paragraph(text("리듬을 남기자.")),
          paragraph(text("다음 달에도.")),
        ],
      },
      { type: "heading", attrs: { level: 3 }, content: [text("예시")] },
      {
        type: "codeBlock",
        attrs: { language: "ts" },
        content: [text('const note = "```";\n  save(note);')],
      },
      { type: "horizontalRule" },
    );
    assertEquals(
      toMarkdown(written),
      [
        "# 가을 회고",
        "## 배운 것",
        "**작게** 시작하고 *매일* 적었다.  \n~~나중에~~ 대신 ``run(`오늘`)``",
        "> 리듬을 남기자.\n>\n> 다음 달에도.",
        "### 예시",
        '````ts\nconst note = "```";\n  save(note);\n````',
        "---",
      ].join("\n\n"),
    );
  },
);

Deno.test(
  "#343 직접 쓴 공통 질문 답 스냅샷: 중첩 목록·링크·이미지·할 일을 변환한다",
  () => {
    const href = { type: "link", attrs: { href: "https://example.com/log" } };
    const written = doc(
      paragraph(
        text("기록 ", href),
        text("원본", href, { type: "bold" }),
        text("을 읽었다.", { type: "underline" }),
      ),
      {
        type: "orderedList",
        attrs: { start: 9 },
        content: [
          listItem(paragraph(text("아침")), {
            type: "bulletList",
            content: [listItem(paragraph(text("산책")))],
          }),
          listItem(paragraph(text("저녁")), {
            type: "bulletList",
            content: [listItem(paragraph(text("정리")))],
          }),
        ],
      },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [paragraph(text("다시 읽기"))],
          },
          {
            type: "taskItem",
            attrs: { checked: true },
            content: [paragraph(text("초안 쓰기"))],
          },
        ],
      },
      {
        type: "image",
        attrs: {
          src: "https://example.com/storage/notebook.png",
          alt: "노트 [표지]",
        },
      },
    );
    assertEquals(
      toMarkdown(written),
      [
        "[기록 **원본**](https://example.com/log)을 읽었다.",
        "9. 아침\n   - 산책\n10. 저녁\n    - 정리",
        "- [ ] 다시 읽기\n- [x] 초안 쓰기",
        "![노트 \\[표지\\]](https://example.com/storage/notebook.png)",
      ].join("\n\n"),
    );
  },
);

Deno.test(
  "#343 알 수 없는 노드 안의 텍스트를 문단으로 남기고 특수문자를 이스케이프한다",
  () => {
    assertEquals(
      toMarkdown(
        doc({
          type: "callout",
          content: [
            paragraph(text("# *기록* `코드` [메모]")),
            paragraph(text("1. 여전히 문장")),
          ],
        }),
      ),
      "\\# \\*기록\\* \\`코드\\` \\[메모\\]\n\n1\\. 여전히 문장",
    );
  },
);

Deno.test(
  "#343 tiptap 문서가 아닌 JSON과 잘못된 JSON은 원문을 유지한다",
  () => {
    for (const value of [
      '{"type":"paragraph"}',
      '{"type":"doc","content":false}',
      '{"title":',
      '["doc"]',
    ]) {
      assertEquals(toMarkdown(` \n${value}\n `), value);
    }
    assertEquals(toMarkdown(doc()), "");
  },
);

Deno.test("#343 목록 항목 첫 줄의 명시적인 줄바꿈도 유지한다", () => {
  assertEquals(
    toMarkdown(
      doc({
        type: "bulletList",
        content: [
          listItem(
            paragraph(text("첫 줄"), { type: "hardBreak" }, text("둘째 줄")),
          ),
        ],
      }),
    ),
    "- 첫 줄  \n  둘째 줄",
  );
});
