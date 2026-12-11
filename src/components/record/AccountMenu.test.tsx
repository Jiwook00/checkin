// F9·G9 (#271): 얼굴을 누르면 바로 /profile, 메뉴에 로그아웃을 두지 않는다 (docs/acceptance.md)
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { Member } from "../../hooks/useAuth";
import IconRail from "./IconRail";
import MobileTopBar from "./MobileTopBar";
import { RECORD_NAV_ITEMS } from "./navItems";

const member: Member = {
  id: "member-1",
  email: "member@example.com",
  nickname: "서연",
  avatar_url: null,
  is_admin: false,
  discord_linked: false,
  notify_comment_dm: false,
  notify_comment_participant_dm: false,
};

const navigation = {
  activePath: "/",
  items: RECORD_NAV_ITEMS,
  onLogout: () => {},
};

function render(element: React.ReactElement) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/"]}>{element}</MemoryRouter>,
  );
}

describe("F9·G9 메뉴 프로필 (#271)", () => {
  it("데스크톱 얼굴 버튼은 팝업이 아니라 /profile 링크다", () => {
    const html = render(<IconRail {...navigation} member={member} />);
    expect(html).toMatch(
      /<a (?=[^>]*href="\/profile")(?=[^>]*aria-label="프로필")[^>]*>/,
    );
    expect(html).not.toContain("계정 메뉴");
    expect(html).not.toContain("popover");
  });

  it("데스크톱 메뉴에 로그아웃이 없다", () => {
    const html = render(<IconRail {...navigation} member={member} />);
    expect(html).not.toContain("로그아웃");
  });

  it("폰 서랍에 로그아웃이 없고 프로필 링크는 남는다", () => {
    const html = render(<MobileTopBar {...navigation} hidden={false} />);
    expect(html).not.toContain("로그아웃");
    expect(html).toContain('href="/profile"');
  });
});
