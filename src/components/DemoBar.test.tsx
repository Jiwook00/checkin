// D7 둘러보기 안내 띠 (docs/acceptance.md, #297)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DemoBar from "./DemoBar";

describe("D7 둘러보기 안내 띠", () => {
  const html = renderToStaticMarkup(<DemoBar />);

  it("D7 '둘러보기 모드 · 예시 데이터' 문구가 있다", () => {
    expect(html).toContain("둘러보기 모드");
    expect(html).toContain("· 예시 데이터");
  });

  it("D7 나가기와 로그인은 둘 다 전체 페이지 이동 링크로 /다", () => {
    const links = [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)</g)];
    expect(links.map(([, href, text]) => [text, href])).toEqual([
      ["나가기", "/"],
      ["로그인", "/"],
    ]);
  });

  it("D7 맨 위에 붙는 36px 먹색 띠이고 안내 영역으로 읽힌다", () => {
    expect(html).toContain("h-9");
    expect(html).toContain("sticky top-0");
    expect(html).toContain("bg-paper-ink");
    expect(html).toContain('aria-label="둘러보기 안내"');
  });

  it("D7 둘러보기 중에는 검색에 노출하지 않는다 (noindex)", () => {
    expect(html).toContain('<meta name="robots" content="noindex"/>');
  });
});
