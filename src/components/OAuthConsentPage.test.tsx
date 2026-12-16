// V60 동의 화면 (#335)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OAuthConsentView } from "./OAuthConsentPage";

const request = {
  kind: "details" as const,
  authorizationId: "a",
  clientName: "Claude",
  clientUri: "https://claude.ai",
  scopes: ["openid", "email"],
};

describe("OAuth 동의 화면", () => {
  it("V60 클라이언트 이름·요청 범위·허용/거절 버튼이 보인다", () => {
    const html = renderToStaticMarkup(
      <OAuthConsentView
        state={request}
        nickname="민지"
        busy={false}
        failed={false}
        onDecide={() => {}}
      />,
    );
    expect(html).toContain("Claude");
    expect(html).toContain("체크인 계정으로 로그인");
    expect(html).toContain("이메일 주소 확인");
    expect(html).toContain("허용");
    expect(html).toContain("거절");
    expect(html).toContain("bg-paper-bg");
  });

  it("V60 불러오는 중이거나 오류면 허용 버튼이 없다", () => {
    for (const state of [{ kind: "loading" }, { kind: "error" }] as const) {
      const html = renderToStaticMarkup(
        <OAuthConsentView
          state={state}
          nickname="민지"
          busy={false}
          failed={false}
          onDecide={() => {}}
        />,
      );
      expect(html).not.toContain("허용");
    }
  });

  it("V60 결정이 실패하면 안내가 보인다", () => {
    const html = renderToStaticMarkup(
      <OAuthConsentView
        state={request}
        nickname="민지"
        busy={false}
        failed
        onDecide={() => {}}
      />,
    );
    expect(html).toContain("처리하지 못했어요");
  });
});
