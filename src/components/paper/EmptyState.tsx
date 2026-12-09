import type { ReactNode } from "react";

interface EmptyStateProps {
  kind: "loading" | "empty" | "error";
  title: ReactNode;
  description?: ReactNode;
  /** 다시 시도·만들기 같은 버튼 */
  action?: ReactNode;
}

export default function EmptyState({
  kind,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div
      role={
        kind === "error" ? "alert" : kind === "loading" ? "status" : undefined
      }
      className="flex flex-col items-center gap-2 rounded-paper-card bg-paper-card px-6 py-12 text-center"
    >
      {kind === "loading" && (
        <span
          aria-hidden
          className="mb-1 size-5 animate-spin rounded-full border-2 border-paper-line border-t-paper-ink motion-reduce:animate-none"
        />
      )}
      <p
        className={`font-paper-title text-base font-semibold ${kind === "error" ? "text-error" : "text-paper-ink"}`}
      >
        {title}
      </p>
      {description && (
        <p className="max-w-[32em] text-sm leading-relaxed text-paper-soft">
          {description}
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
