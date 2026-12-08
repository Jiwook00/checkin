import { Link, Outlet } from "react-router-dom";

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
      <h1 className="mb-6 text-xl font-semibold text-ink">관리</h1>
      <ul className="max-w-xl divide-y divide-hairline rounded-xl border border-hairline bg-canvas">
        {adminItems.map(({ path, label, description }) => (
          <li key={path}>
            <Link
              to={path}
              aria-label={label}
              aria-describedby={`admin-description-${path}`}
              className="flex items-center justify-between gap-3 rounded-lg px-4 py-3.5 hover:bg-surface-card focus-visible:outline-primary"
            >
              <span>
                <span className="block font-semibold text-ink">{label}</span>
                <span
                  id={`admin-description-${path}`}
                  className="mt-1 block text-sm text-muted"
                >
                  {description}
                </span>
              </span>
              <svg
                viewBox="0 0 24 24"
                className="size-5 shrink-0 fill-none stroke-muted stroke-2"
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
        className="mb-4 inline-flex min-h-10 items-center gap-1 rounded-md px-1 text-sm text-muted hover:text-ink focus-visible:outline-primary"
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
