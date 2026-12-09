// G19 로그인 화면 (docs/acceptance.md, #234)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const local = vi.hoisted(() => ({ on: false }));
vi.mock("../lib/local-dev", () => ({
  get IS_LOCAL_SUPABASE() {
    return local.on;
  },
  LOCAL_SEED_ACCOUNTS: [
    { email: "minji@checkin.local", nickname: "민지" },
    { email: "seoyeon@checkin.local", nickname: "서연" },
  ],
}));

import LoginPage from "./LoginPage";

function render(props: { error?: string; local?: boolean; now?: Date } = {}) {
  local.on = props.local ?? false;
  return renderToStaticMarkup(
    <LoginPage
      onLogin={() => {}}
      onLocalLogin={() => {}}
      error={props.error}
      now={props.now ?? new Date("2026-12-02T12:00:00+09:00")}
    />,
  );
}

function card(html: string) {
  const start = html.indexOf("data-login-card");
  expect(start).toBeGreaterThan(-1);
  return html.slice(start, html.indexOf("</section>", start));
}

describe("로그인 화면", () => {
  it("G19 카드 안에 로고 C·Checkin·소개 문구·Google 로그인 버튼이 있다", () => {
    const inside = card(render());
    expect(inside).toContain(">C<");
    expect(inside).toContain("Checkin");
    expect(inside).toContain("개발자 월간 회고 모임");
    expect(inside).toContain("Google로 로그인");
  });

  it("G19 바탕은 종이 크림이고 카드는 종이 카드 토큰이다", () => {
    const html = render();
    expect(html).toContain("bg-paper-bg");
    expect(card(html)).toContain("bg-paper-card");
    expect(html).not.toContain("bg-surface");
  });

  it("G19 카드 위쪽 띠가 이번 달(서울 기준) 색이다", () => {
    expect(render({ now: new Date("2026-12-02T12:00:00+09:00") })).toContain(
      "var(--color-month-12)",
    );
    // UTC로는 11월 30일이지만 서울은 12월 1일
    expect(render({ now: new Date("2026-11-30T16:00:00Z") })).toContain(
      "var(--color-month-12)",
    );
    expect(render({ now: new Date("2026-07-15T12:00:00+09:00") })).toContain(
      "var(--color-month-7)",
    );
  });

  it("G19 화이트리스트 밖 안내(#169)는 같은 카드 안에서 alert로 보인다", () => {
    const html = render({ error: "접근 권한이 없는 계정입니다." });
    const inside = card(html);
    expect(inside).toContain('role="alert"');
    expect(inside).toContain("접근 권한이 없는 계정입니다.");
    expect(inside).toContain("Google로 로그인");
  });

  it("G19 오류가 없으면 alert가 없다", () => {
    expect(render()).not.toContain('role="alert"');
  });

  it("G19 로컬에서는 시드 계정 버튼이 카드 아래에 있고 운영에서는 없다", () => {
    const html = render({ local: true });
    const inside = card(html);
    expect(inside).not.toContain("서연");
    const after = html.slice(html.indexOf("</section>"));
    expect(after).toContain(">서연<");
    expect(after).toContain(">민지<");
    expect(render({ local: false })).not.toContain("서연");
  });
});
