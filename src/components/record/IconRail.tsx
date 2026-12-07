import MemberAvatar from "../MemberAvatar";
import { CURRENT_NAV_LABEL, RECORD_NAV_ITEMS } from "./navItems";

interface IconRailProps {
  memberId: string;
  nickname: string;
  avatarUrl: string | null | undefined;
  isAdmin: boolean;
}

// 맨 왼쪽 아이콘 메뉴 줄. 어느 탭에서나 같은 자리에 있고, 이 이슈에서는 모양만 있다.
export default function IconRail({
  memberId,
  nickname,
  avatarUrl,
  isAdmin,
}: IconRailProps) {
  return (
    <nav
      aria-label="메뉴"
      className="hidden flex-col items-center gap-5 border-r border-paper-line bg-paper-menu py-4 [grid-area:rail] md:flex md:sticky md:top-0 md:h-screen"
    >
      <span
        aria-label="Checkin"
        className="grid size-[42px] place-items-center rounded-paper-menu bg-paper-ink pt-[3px] font-paper-title text-2xl leading-none text-paper-white"
      >
        C
      </span>
      <ul className="grid gap-1.5">
        {RECORD_NAV_ITEMS.filter((item) => isAdmin || !item.adminOnly).map(
          ({ label, icon }) => {
            const current = label === CURRENT_NAV_LABEL;
            return (
              <li key={label}>
                <button
                  type="button"
                  aria-current={current ? "page" : undefined}
                  className={`grid w-[58px] justify-items-center gap-[3px] rounded-paper-menu pt-2 pb-1.5 ${
                    current
                      ? "bg-paper-ink text-paper-white"
                      : "text-paper-soft hover:bg-black/5 hover:text-paper-ink"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-[22px] fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]"
                  >
                    {icon}
                  </svg>
                  <span className="font-paper-title text-[11px]">{label}</span>
                </button>
              </li>
            );
          },
        )}
      </ul>
      <button
        type="button"
        aria-label="프로필"
        className="mt-auto rounded-full p-[3px]"
      >
        <MemberAvatar
          memberId={memberId}
          name={nickname}
          avatarUrl={avatarUrl}
          size={34}
        />
      </button>
    </nav>
  );
}
