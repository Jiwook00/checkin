import { useId, useRef } from "react";
import { Link } from "react-router-dom";
import type { Member } from "../../hooks/useAuth";
import MemberAvatar from "../MemberAvatar";
import type { NavigationProps } from "./navItems";

export default function IconRail({
  member,
  items,
  activePath,
  onLogout,
}: NavigationProps & { member: Member }) {
  const accountMenu = useRef<HTMLDivElement>(null);
  const accountMenuId = useId();
  const profileActive = activePath === "/profile";

  return (
    <nav
      aria-label="메뉴"
      onKeyDown={(event) => {
        if (accountMenu.current?.matches(":popover-open"))
          event.stopPropagation();
      }}
      className="hidden w-[76px] shrink-0 flex-col items-center gap-5 border-r border-paper-line bg-paper-menu py-4 md:sticky md:top-0 md:flex md:h-dvh"
    >
      <Link
        to="/"
        aria-label="Checkin 처음으로"
        className="grid size-[42px] place-items-center rounded-paper-menu bg-paper-ink pt-[3px] font-paper-display text-2xl leading-none text-paper-white"
      >
        C
      </Link>
      <ul className="grid gap-1.5">
        {items.map(({ label, icon, to }) => (
          <li key={to}>
            <Link
              to={to}
              aria-current={activePath === to ? "page" : undefined}
              className="grid w-[58px] justify-items-center gap-[3px] rounded-paper-menu pt-2 pb-1.5 text-paper-soft hover:bg-paper-ink/5 hover:text-paper-ink aria-[current=page]:bg-paper-ink aria-[current=page]:text-paper-white"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[22px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]"
              >
                {icon}
              </svg>
              <span className="font-paper-title text-[11px] leading-[1.3] font-medium">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-label="계정 메뉴"
        popoverTarget={accountMenuId}
        className={`mt-auto rounded-full p-[3px] ${profileActive ? "ring-2 ring-paper-ink" : "hover:bg-paper-ink/5"}`}
      >
        <MemberAvatar
          key={member.avatar_url}
          memberId={member.id}
          name={member.nickname}
          avatarUrl={member.avatar_url}
          size={34}
        />
      </button>
      <div
        ref={accountMenu}
        id={accountMenuId}
        popover="auto"
        aria-label="계정"
        className="fixed inset-auto bottom-4 left-[68px] m-0 min-w-32 rounded-paper-card border border-paper-line bg-paper-card p-2 font-paper-title text-paper-ink shadow-lg"
      >
        <Link
          to="/profile"
          aria-current={profileActive ? "page" : undefined}
          onClick={() => accountMenu.current?.hidePopover()}
          className="block rounded-paper-day px-3 py-2 hover:bg-paper-menu"
        >
          프로필
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full rounded-paper-day px-3 py-2 text-left hover:bg-paper-menu"
        >
          로그아웃
        </button>
      </div>
    </nav>
  );
}
