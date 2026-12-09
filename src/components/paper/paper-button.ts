export type PaperButtonVariant = "ink" | "line" | "onBanner";
export type PaperButtonSize = "md" | "sm";

const VARIANTS: Record<PaperButtonVariant, string> = {
  ink: "bg-paper-ink text-paper-white hover:bg-paper-ink/85 focus-visible:outline-paper-ink",
  line: "border border-paper-line bg-paper-card text-paper-ink hover:border-paper-ink focus-visible:outline-paper-ink",
  // 달 배너가 정한 글자색(--on) 위에 18%만 깐다
  onBanner:
    "bg-[color-mix(in_srgb,var(--on,var(--color-paper-white))_18%,transparent)] text-(--on,var(--color-paper-white)) hover:bg-[color-mix(in_srgb,var(--on,var(--color-paper-white))_28%,transparent)] focus-visible:outline-(--on,var(--color-paper-white))",
};

const SIZES: Record<PaperButtonSize, string> = {
  md: "min-h-10 px-4 py-2 text-[15px]",
  sm: "min-h-8 px-3 py-1 text-[13px]",
};

/** `<Link>`·`<a>`도 같은 모양으로 쓸 때 */
export function paperButtonClass(
  variant: PaperButtonVariant = "ink",
  size: PaperButtonSize = "md",
) {
  return `inline-flex items-center justify-center gap-1.5 rounded-paper-pill font-paper-title leading-[1.3] font-semibold whitespace-nowrap no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]}`;
}
