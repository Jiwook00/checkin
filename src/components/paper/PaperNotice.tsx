import type { ReactNode } from "react";

interface PaperNoticeProps {
  /** error는 바로 읽히는 경고(`alert`), info는 알려 주는 안내(`status`) */
  tone?: "info" | "error";
  title: ReactNode;
  children?: ReactNode;
}

const TONES = {
  info: "border-paper-line bg-paper-context",
  error:
    "border-error/50 bg-[color-mix(in_srgb,var(--color-error)_8%,var(--color-paper-card))]",
};

/** 입력 아래·모달 안에 놓는 종이 안내 칸. 제목 한 줄과 이유·다음 행동 */
export default function PaperNotice({
  tone = "info",
  title,
  children,
}: PaperNoticeProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-paper-field border px-4 py-3 ${TONES[tone]}`}
    >
      <p
        className={`font-paper-title text-sm font-semibold ${tone === "error" ? "text-error" : "text-paper-ink"}`}
      >
        {title}
      </p>
      {children && (
        <p className="mt-1 text-[13px] leading-relaxed text-paper-soft">
          {children}
        </p>
      )}
    </div>
  );
}
