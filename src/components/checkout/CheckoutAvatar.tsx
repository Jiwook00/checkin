import { personTone } from "../../lib/checkout-peek";
import type { CssVars } from "../record/cssVars";

const sizes = {
  award: "size-7 text-xs lg:size-10 lg:text-[15px]",
  row: "size-[26px] text-[11px] lg:size-[30px] lg:text-xs",
  card: "size-9 text-sm",
};

/** 사람마다 달 색 하나를 돌려 쓰는 동그라미 (멤버 순서 기준) */
export default function CheckoutAvatar({
  people,
  who,
  size,
}: {
  people: string[];
  who: string;
  size: keyof typeof sizes;
}) {
  const month = personTone(people, who);
  return (
    <span
      aria-hidden="true"
      style={
        {
          "--mc": `var(--color-month-${month})`,
          "--on": `var(--color-month-${month}-ink)`,
        } as CssVars
      }
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-paper-card bg-(--mc) font-bold text-(--on) ${sizes[size]}`}
    >
      {[...who][0]}
    </span>
  );
}
