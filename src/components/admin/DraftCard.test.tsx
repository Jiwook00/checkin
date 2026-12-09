// G21 리마인더 초안 카드 (docs/acceptance.md, #236)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AvatarConfig } from "../../types";
import DraftCard from "./DraftCard";

const avatar: AvatarConfig = {
  color: "blue",
  shape: "round",
  eyes: "dots",
  nose: "none",
  mouth: "smile",
};

const noop = () => Promise.resolve(null);

function render(face?: AvatarConfig) {
  return renderToStaticMarkup(
    <DraftCard
      nickname="민지"
      avatar={face}
      written={false}
      generating={false}
      onGenerate={() => {}}
      onReview={noop}
      onSend={noop}
    />,
  );
}

describe("G21 초안 카드", () => {
  it("G21 멤버 이름 옆에 얼굴이 있다", () => {
    const html = render(avatar);
    const title = html.slice(html.indexOf("<h3"), html.indexOf("</h3>"));
    expect(title).toContain("민지");
    expect(html.slice(0, html.indexOf("<h3"))).toContain("<svg");
  });

  it("G21 얼굴을 모르면 얼굴 없이 이름만 보인다", () => {
    expect(render()).not.toContain("<svg");
  });
});
