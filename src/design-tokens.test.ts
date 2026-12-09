import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function runCheck(dir: string) {
  const result = spawnSync("node", ["scripts/check-design-tokens.mjs", dir], {
    encoding: "utf8",
  });
  return { status: result.status, stderr: result.stderr };
}

describe("F33 옛 기본 토큰 검사", () => {
  it("F33 옛 토큰 클래스·변수와 기본 팔레트 색을 찾아낸다", () => {
    const dir = mkdtempSync(join(tmpdir(), "tokens-"));
    mkdirSync(join(dir, "nested"));
    writeFileSync(
      join(dir, "nested", "Old.tsx"),
      [
        'const a = "bg-canvas text-ink hover:bg-surface-card";',
        'const b = "border-hairline-soft text-muted-soft bg-primary/50";',
        'const c = "bg-badge-orange text-on-primary bg-brand-accent";',
        'const d = "text-red-500 bg-emerald-50 text-white hover:bg-black/5";',
        'const e = "var(--color-ink)";',
      ].join("\n"),
    );
    const { status, stderr } = runCheck(dir);
    expect(status).toBe(1);
    for (const found of [
      "bg-canvas",
      "text-ink",
      "hover:bg-surface-card".replace("hover:", ""),
      "border-hairline-soft",
      "text-muted-soft",
      "bg-primary",
      "bg-badge-orange",
      "text-on-primary",
      "bg-brand-accent",
      "text-red-500",
      "bg-emerald-50",
      "text-white",
      "bg-black",
      "--color-ink",
    ]) {
      expect(stderr).toContain(`\`${found}`);
    }
  });

  it("F33 종이 토큰과 의미 토큰은 통과한다", () => {
    const dir = mkdtempSync(join(tmpdir(), "tokens-"));
    writeFileSync(
      join(dir, "Paper.tsx"),
      [
        'const a = "bg-paper-card text-paper-ink border-paper-line";',
        'const b = "text-month-3-ink bg-month-3 bg-emo-red text-error";',
        'const c = "text-(--current-month-color) bg-paper-white/50";',
      ].join("\n"),
    );
    expect(runCheck(dir).status).toBe(0);
  });

  it("F33 src/에 옛 기본 토큰 클래스와 Tailwind 기본 팔레트 색이 남지 않는다", () => {
    const { status, stderr } = runCheck("src");
    expect(stderr).toBe("");
    expect(status).toBe(0);
  });
});
