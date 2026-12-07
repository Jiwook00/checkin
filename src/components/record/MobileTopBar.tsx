import { useState } from "react";
import { CURRENT_NAV_LABEL, RECORD_NAV_ITEMS } from "./navItems";

// 폰의 위쪽 막대: 로고 · 지금 탭 · ☰. 서랍은 메뉴 모양만 보여 준다.
export default function MobileTopBar({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative z-20 flex items-center gap-2.5 border-b border-paper-line bg-paper-context py-2.5 pr-3 pl-4 [grid-area:bar] md:hidden">
      <span className="font-paper-title text-2xl leading-none">Checkin</span>
      <span className="flex-1 font-paper-title text-[15px] text-paper-soft">
        {CURRENT_NAV_LABEL}
      </span>
      <button
        type="button"
        aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="size-10 rounded-paper-day text-lg hover:bg-black/5"
      >
        ☰
      </button>
      {open && (
        <ul className="absolute top-full right-3 grid min-w-40 gap-0.5 rounded-paper-card bg-paper-card p-2 shadow-lg">
          {RECORD_NAV_ITEMS.filter((item) => isAdmin || !item.adminOnly).map(
            ({ label }) => (
              <li key={label}>
                <button
                  type="button"
                  aria-current={
                    label === CURRENT_NAV_LABEL ? "page" : undefined
                  }
                  className="w-full rounded-paper-day px-3 py-2 text-left font-paper-title text-base text-paper-soft aria-[current=page]:bg-paper-ink aria-[current=page]:text-paper-white"
                >
                  {label}
                </button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
