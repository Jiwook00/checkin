import type { ReactNode } from "react";

export type ChipTone = "neutral" | "ink" | "outline" | "warn" | "error";

// 종이 토큰으로 칠한 작은 알약. 상태·규칙 채점 표시에 쓴다
const TONES: Record<ChipTone, string> = {
  neutral: "bg-paper-context text-paper-soft",
  ink: "bg-paper-ink text-paper-white",
  outline: "border border-paper-ink text-paper-ink",
  warn: "bg-[color-mix(in_srgb,var(--color-warning)_22%,var(--color-paper-card))] text-paper-ink",
  error:
    "bg-[color-mix(in_srgb,var(--color-error)_10%,var(--color-paper-card))] text-error",
};

export default function Chip({
  tone = "neutral",
  children,
}: {
  tone?: ChipTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-paper-pill px-2.5 py-0.5 font-paper-title text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
