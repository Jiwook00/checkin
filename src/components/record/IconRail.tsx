import { Link } from "react-router-dom";
import { preloadOn } from "../../lib/screens";
import type { Member } from "../../hooks/useAuth";
import MemberAvatar from "../MemberAvatar";
import type { NavigationProps } from "./navItems";

export default function IconRail({
  member,
  items,
  activePath,
}: NavigationProps & { member: Member }) {
  const profileActive = activePath === "/profile";

  return (
    <nav
      aria-label="메뉴"
      className="hidden w-[76px] shrink-0 flex-col items-center gap-5 border-r border-paper-line bg-paper-menu py-4 md:sticky md:top-app md:flex md:h-app"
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
              {...preloadOn(to)}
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
      <Link
        to="/profile"
        {...preloadOn("/profile")}
        aria-label="프로필"
        aria-current={profileActive ? "page" : undefined}
        className={`mt-auto rounded-full p-[3px] ${profileActive ? "ring-2 ring-paper-ink" : "hover:bg-paper-ink/5"}`}
      >
        <MemberAvatar
          key={member.avatar_url}
          memberId={member.id}
          name={member.nickname}
          avatarUrl={member.avatar_url}
          size={34}
        />
      </Link>
    </nav>
  );
}
