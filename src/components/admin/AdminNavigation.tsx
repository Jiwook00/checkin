import { Link, Outlet } from "react-router-dom";
import PageHeader from "../paper/PageHeader";

const adminItems = [
  {
    path: "reminders",
    label: "리마인더",
    description: "공통 질문을 고르고 회고 리마인더 초안을 검토해요.",
  },
  {
    path: "announcements",
    label: "공지",
    description: "기록에 보일 공지를 등록하고 수정해요.",
  },
];

export function AdminHome() {
  return (
    <main>
      <PageHeader title="관리" />
      <ul className="grid gap-4 md:grid-cols-2">
        {adminItems.map(({ path, label, description }) => (
          <li key={path}>
            <Link
              to={path}
              aria-label={label}
              aria-describedby={`admin-description-${path}`}
              className="flex h-full items-center justify-between gap-3 rounded-paper-card bg-paper-card p-5 no-underline transition-colors hover:bg-paper-context focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink md:p-6"
            >
              <span>
                <span className="block font-paper-title text-lg font-bold text-paper-ink">
                  {label}
                </span>
                <span
                  id={`admin-description-${path}`}
                  className="mt-1 block text-sm leading-relaxed text-paper-soft"
                >
                  {description}
                </span>
              </span>
              <svg
                viewBox="0 0 24 24"
                className="size-5 shrink-0 fill-none stroke-paper-soft stroke-2"
                aria-hidden="true"
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}

export function AdminSection() {
  return (
    <main>
      <Link
        to="/admin"
        aria-label="관리로 돌아가기"
        className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-paper-pill px-1 text-sm text-paper-soft no-underline hover:text-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4 fill-none stroke-current stroke-2"
          aria-hidden="true"
        >
          <path d="m15 6-6 6 6 6" />
        </svg>
        관리
      </Link>
      <Outlet />
    </main>
  );
}
