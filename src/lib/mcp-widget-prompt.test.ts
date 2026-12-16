import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prompts } from "../../supabase/functions/checkin-mcp/prompts";

// 요청문 원문은 코드 상수가 기준이고 문서는 그 내용을 옮긴다 (#353)
describe("#353 위젯 요청문", () => {
  it("docs/mcp-connector.md의 위젯 요청문이 코드 상수와 같다", () => {
    const doc = readFileSync("docs/mcp-connector.md", "utf8");
    for (const prompt of prompts) {
      expect(doc).toContain("```text\n" + prompt.text + "\n```");
    }
  });
});
