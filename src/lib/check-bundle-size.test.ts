import { describe, expect, it } from "vitest";
import { firstScreenScripts } from "../../scripts/check-bundle-size.mjs";

describe("P11 첫 화면 JS 검사", () => {
  it("P11 index.html이 바로 부르는 script와 modulepreload만 첫 화면 JS로 센다", () => {
    const html = `<head>
      <script type="module" crossorigin src="/assets/index-a.js"></script>
      <link rel="modulepreload" crossorigin href="/assets/vendor-b.js">
      <link rel="stylesheet" crossorigin href="/assets/index-c.css">
      <link rel="preload" href="/assets/font.js">
    </head>`;
    expect(firstScreenScripts(html)).toEqual([
      "assets/index-a.js",
      "assets/vendor-b.js",
    ]);
  });
});
