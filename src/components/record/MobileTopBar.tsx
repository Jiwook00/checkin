import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { NavigationProps } from "./navItems";

const menuItem =
  "block rounded-paper-day px-3 py-2 font-semibold text-paper-ink hover:bg-paper-menu aria-[current=page]:bg-paper-ink aria-[current=page]:text-paper-white";

export default function MobileTopBar({
  activePath,
  items,
  onLogout,
  hidden,
}: NavigationProps & { hidden: boolean }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => drawer.current?.close();
  const label =
    items.find((item) => item.to === activePath)?.label ??
    (activePath === "/profile" ? "프로필" : "");

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    const onChange = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <div
      className={
        hidden
          ? "hidden"
          : "sticky top-0 z-30 font-paper-title text-paper-ink md:hidden"
      }
    >
      <header className="flex items-center gap-2.5 border-b border-paper-line bg-paper-context py-2.5 pr-3 pl-4">
        <Link to="/" className="text-2xl leading-none font-bold">
          Checkin
        </Link>
        <span className="flex-1 text-[15px] font-semibold text-paper-soft">
          {label}
        </span>
        <button
          type="button"
          aria-label="메뉴 열기"
          aria-expanded={open}
          onClick={() => {
            drawer.current?.showModal();
            setOpen(true);
          }}
          className="size-10 rounded-paper-day text-lg hover:bg-paper-menu"
        >
          ☰
        </button>
      </header>
      <dialog
        ref={drawer}
        aria-label="탭 메뉴"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(280px,80vw)] max-w-none bg-paper-context text-paper-ink backdrop:bg-paper-ink/40"
      >
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between border-b border-paper-line px-4 py-3">
            <Link to="/" onClick={close} className="text-xl font-bold">
              Checkin
            </Link>
            <button
              type="button"
              onClick={close}
              aria-label="메뉴 닫기"
              className="rounded-paper-day px-3 py-2 font-semibold hover:bg-paper-menu"
            >
              닫기 ✕
            </button>
          </div>
          <nav aria-label="메뉴" className="grid gap-1 p-3">
            {items.map(({ label, to }) => (
              <Link
                key={to}
                to={to}
                onClick={close}
                aria-current={activePath === to ? "page" : undefined}
                className={menuItem}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-paper-line p-3">
            <Link
              to="/profile"
              onClick={close}
              aria-current={activePath === "/profile" ? "page" : undefined}
              className={menuItem}
            >
              프로필
            </Link>
            <button
              type="button"
              onClick={() => {
                close();
                onLogout();
              }}
              className={`w-full text-left ${menuItem}`}
            >
              로그아웃
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
