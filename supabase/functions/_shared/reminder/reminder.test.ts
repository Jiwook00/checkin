// 리마인더 코어의 순수 함수 테스트 (#146). E15~E17
//
// 프롬프트·요청 객체(build*Request, *_PROMPTS)는 평가 하네스의 호출 캐시·기준선이 지킨다. 여기서는 다루지 않는다

import { assert, assertEquals } from "jsr:@std/assert@1";
import { checkEvidence, prepareSource } from "./evidence.ts";
import { parseExtract } from "./extract.ts";
import {
  composeMail,
  type GenerateInput,
  parseGenerate,
  selectMaterials,
} from "./generate.ts";
import {
  classifySource,
  compareRepresentative,
  type RetroRow,
} from "./source.ts";

const source = prepareSource(
  [
    "## 이번 달 목표",
    "",
    "- **매일 아침 30분** 사이드 프로젝트 하기\\",
    "- [블로그](https://blog.test) 글을 두 편 쓰기",
    "",
    "> 생각보다 꾸준히 하기가 어려웠다.",
  ].join("\n"),
);

Deno.test("E15 근거가 원문에 있으면 서식이 달라도 통과한다", () => {
  assert(checkEvidence(source, "매일 아침 30분 사이드 프로젝트 하기").ok);
  assert(checkEvidence(source, "블로그 글을 두 편 쓰기").ok);
  assert(checkEvidence(source, "생각보다 꾸준히 하기가 어려웠다.").ok);
});

Deno.test(
  "E15 문장부호만 바뀐 근거는 near_miss, 원문에 없으면 not_found, 짧으면 too_short",
  () => {
    assertEquals(checkEvidence(source, "생각보다, 꾸준히 하기가 어려웠다!"), {
      ok: false,
      reason: "near_miss",
    });
    assertEquals(checkEvidence(source, "매일 저녁 한 시간 운동을 했다"), {
      ok: false,
      reason: "not_found",
    });
    assertEquals(checkEvidence(source, "블로그"), {
      ok: false,
      reason: "too_short",
    });
  },
);

Deno.test(
  "E15 근거를 통과한 항목만 재료로 쓰고, 원문이 없으면 재료도 없다",
  () => {
    const extract = {
      result: {
        goals: [
          {
            evidence: "매일 아침 30분 사이드 프로젝트 하기",
            text: "아침 루틴",
          },
        ],
        moments: [{ evidence: "지어낸 문장이 여기에 있다", text: "지어냄" }],
      },
    };
    const markdown = "- **매일 아침 30분** 사이드 프로젝트 하기";
    assertEquals(selectMaterials(extract, markdown), {
      materials: [
        {
          kind: "goal",
          evidence: "매일 아침 30분 사이드 프로젝트 하기",
          text: "아침 루틴",
        },
      ],
      dropped: 1,
    });
    assertEquals(selectMaterials(extract, null), { materials: [], dropped: 2 });
    assertEquals(selectMaterials(undefined, markdown), {
      materials: [],
      dropped: 0,
    });
  },
);

Deno.test(
  "E16 모델 응답이 JSON이 아니거나 모양이 틀리면 던지지 않고 사유를 돌려준다",
  () => {
    for (const text of ["", "{", "null", "[]"]) {
      assertEquals(typeof parseExtract(text), "string");
      assertEquals(typeof parseGenerate(text), "string");
    }
    assertEquals(
      typeof parseExtract(
        JSON.stringify({ goals: [{ text: "근거 없음" }], moments: [] }),
      ),
      "string",
    );
    assertEquals(
      typeof parseGenerate(
        JSON.stringify({
          opening: "a",
          callbackItem: 1.5,
          callback: "b",
          commonQuestion: "c",
          closing: "d",
        }),
      ),
      "string",
    );

    const ok = { goals: [{ evidence: "e", text: "t" }], moments: [], extra: 1 };
    assertEquals(parseExtract(JSON.stringify(ok)), {
      goals: ok.goals,
      moments: [],
    });
  },
);

Deno.test(
  "E16 메일은 인사·콜백·공통 질문·공지·마무리 순서이고 공지는 코드가 붙인다",
  () => {
    const input: GenerateInput = {
      name: "갈피",
      month: "11월",
      voteOpen: true,
      commonQuestion: "q",
      materials: [],
      dropped: 0,
      notice: {
        writeLine: "회고 쓰러 가기: https://site.test",
        scheduleLine: "투표: https://site.test/vote",
      },
    };
    const result = parseGenerate(
      JSON.stringify({
        opening: " 안녕하세요 ",
        callbackItem: 0,
        callback: "",
        commonQuestion: "이번 달 가장 오래 붙잡은 질문은?",
        closing: "다음 모임에서 만나요",
      }),
    );
    assert(typeof result !== "string");
    assertEquals(
      composeMail(input, result),
      [
        "안녕하세요",
        "이번 달 가장 오래 붙잡은 질문은?",
        "회고 쓰러 가기: https://site.test\n투표: https://site.test/vote",
        "다음 모임에서 만나요",
      ].join("\n\n"),
    );
  },
);

const row = (over: Partial<RetroRow>): RetroRow => ({
  id: "r1",
  title: "회고",
  session: "2026-11",
  member_id: "m1",
  content_type: "url",
  parse_status: "ok",
  content_markdown: "본문",
  created_at: "2026-11-01T00:00:00Z",
  ...over,
});

Deno.test(
  "E17 본문 상태: 파싱 실패·빈 본문은 failed, 짧은 직접 작성 글은 ambiguous",
  () => {
    assertEquals(classifySource(row({})).state, "normal");
    assertEquals(
      classifySource(row({ parse_status: "failed" })).state,
      "failed",
    );
    assertEquals(
      classifySource(row({ content_markdown: "  " })).state,
      "failed",
    );
    assertEquals(
      classifySource(row({ parse_status: "degraded" })).state,
      "ambiguous",
    );
    const written = { content_type: "written" as const, parse_status: null };
    assertEquals(
      classifySource(row({ ...written, content_markdown: "가".repeat(200) }))
        .state,
      "ambiguous",
    );
    assertEquals(
      classifySource(row({ ...written, content_markdown: "가".repeat(201) }))
        .state,
      "normal",
    );
  },
);

Deno.test(
  "E17 대표글은 정상 본문 → 긴 본문 → 먼저 쓴 글 순서로 결정적으로 고른다",
  () => {
    const failed = classifySource(row({ id: "a", parse_status: "failed" }));
    const short = classifySource(row({ id: "b", content_markdown: "짧다" }));
    const long = classifySource(
      row({ id: "c", content_markdown: "조금 더 길다" }),
    );
    const longLater = classifySource(
      row({
        id: "d",
        content_markdown: "조금 더 길다",
        created_at: "2026-11-02T00:00:00Z",
      }),
    );
    const sorted = [failed, short, longLater, long].sort(compareRepresentative);
    assertEquals(
      sorted.map((r) => r.id),
      ["c", "d", "b", "a"],
    );
    assertEquals(compareRepresentative(long, long), 0);
  },
);
