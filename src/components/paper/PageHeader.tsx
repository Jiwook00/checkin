import type { ReactNode } from "react";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** 오른쪽(폰은 아래 줄)에 놓을 버튼 */
  actions?: ReactNode;
}

export default function PageHeader({
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:mb-6">
      <div className="min-w-0">
        <h1 className="font-paper-title text-[22px] leading-tight font-bold tracking-[-0.02em] text-paper-ink md:text-[26px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-paper-soft">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
