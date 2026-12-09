interface PaperSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** 화면에 보이는 설명이 없을 때 읽어 줄 이름. 보이는 설명이 있으면 `labelledBy`로 잇는다 */
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
}

export default function PaperSwitch({
  checked,
  onChange,
  label,
  labelledBy,
  disabled,
}: PaperSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-paper-pill transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none ${checked ? "bg-paper-ink" : "bg-paper-line"}`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-paper-white transition-transform motion-reduce:transition-none ${checked ? "translate-x-5" : ""}`}
      />
    </button>
  );
}
