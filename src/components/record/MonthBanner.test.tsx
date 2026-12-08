// F13·G11 "날짜를 정하는 중이에요" 배너 (docs/acceptance.md, #190)
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import MonthBanner from "./MonthBanner";

function render(props: {
  vote: "open" | "none" | null;
  isAdmin: boolean;
  allowAdd?: boolean;
  countdown?: number | null;
}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <MonthBanner
        month="2026-12"
        articles={[]}
        highlightedAuthor={null}
        allFacesUp={false}
        onHighlight={() => {}}
        countdown={props.countdown ?? null}
        onAddClick={() => {}}
        allowAdd={props.allowAdd ?? true}
        vote={props.vote}
        isAdmin={props.isAdmin}
      />
    </MemoryRouter>,
  );
}

describe("정하는 중 배너", () => {
  it("F13 투표가 열려 있으면 날짜를 정하는 중 문구와 투표하러 가기, 글 추가가 보인다", () => {
    const html = render({ vote: "open", isAdmin: false });
    expect(html).toContain("날짜를 정하는 중이에요");
    expect(html).toContain("투표하러 가기");
    expect(html).toContain('href="/vote"');
    expect(html).toContain("+ 글 추가");
    expect(html).not.toContain("명이 썼어요");
  });

  it("F13 투표가 없으면 관리자에게 투표 만들기가, 멤버에게 아직 일정이 없어요가 보인다", () => {
    const admin = render({ vote: "none", isAdmin: true });
    expect(admin).toContain("투표 만들기");
    expect(admin).toContain('href="/vote"');
    expect(admin).not.toContain("아직 일정이 없어요");
    const member = render({ vote: "none", isAdmin: false });
    expect(member).toContain("아직 일정이 없어요");
    expect(member).not.toContain("투표 만들기");
    expect(member).not.toContain("투표하러 가기");
    expect(member).toContain("+ 글 추가");
  });

  it("F13 정하는 중이 아니면 안내 없이 쓴 사람 수를 보여 준다", () => {
    const html = render({ vote: null, isAdmin: true, allowAdd: false });
    expect(html).not.toContain("날짜를 정하는 중이에요");
    expect(html).not.toContain("투표");
    expect(html).toContain("0명이 썼어요");
  });
});
