import { useState } from "react";
import { AVATAR_LABELS, randomAvatar } from "../lib/avatar";
import type { AvatarConfig } from "../types";
import EmotionBlob from "./EmotionBlob";
import PaperButton from "./paper/PaperButton";

interface EmotionPickerProps {
  value: AvatarConfig;
  onChange: (config: AvatarConfig) => void;
}

type Axis = keyof typeof AVATAR_LABELS;

const TITLES: Record<Axis, string> = {
  color: "색상",
  shape: "모양",
  eyes: "눈",
  brows: "눈썹",
  nose: "코",
  mouth: "입",
  cheeks: "볼",
  extra: "소품",
};

const TABS: { label: string; axes: Axis[] }[] = [
  { label: "얼굴", axes: ["eyes", "brows", "nose", "mouth"] },
  { label: "꾸미기", axes: ["cheeks", "extra"] },
  { label: "색·모양", axes: ["color", "shape"] },
];

function AxisOptions({
  axis,
  value,
  onChange,
}: EmotionPickerProps & { axis: Axis }) {
  // 새 축이 없는 예전 얼굴은 "없음"이 골라진 것으로 보인다
  const current = value[axis] ?? "none";

  return (
    <div>
      <p className="mb-2 font-paper-title text-[13px] font-semibold text-paper-soft">
        {TITLES[axis]}
      </p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(AVATAR_LABELS[axis]).map(([v, label]) => {
          const selected = current === v;
          const select = () => onChange({ ...value, [axis]: v });

          return axis === "color" ? (
            <button
              key={v}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={selected}
              onClick={select}
              className={`size-7 rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink ${
                selected
                  ? "scale-110 border-paper-ink"
                  : "border-transparent hover:scale-105"
              }`}
              style={{
                backgroundColor: `var(--color-emo-${v})`,
              }}
            />
          ) : (
            <button
              key={v}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={selected}
              onClick={select}
              className={`flex size-11 items-center justify-center rounded-paper-day border transition-colors focus-visible:outline-2 focus-visible:outline-paper-ink ${
                selected
                  ? "border-paper-ink bg-paper-context"
                  : "border-paper-line bg-paper-card hover:border-paper-soft"
              }`}
            >
              <EmotionBlob avatar={{ ...value, [axis]: v }} size={34} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// 부모가 높이를 정해 스크롤하고, 탭 줄은 위에 붙어 있는다
export default function EmotionPicker({ value, onChange }: EmotionPickerProps) {
  const [tab, setTab] = useState(0);

  return (
    <div>
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-paper-card py-3">
        <div className="flex flex-1 gap-1 rounded-paper-field bg-paper-context p-1">
          {TABS.map((t, i) => (
            <button
              key={t.label}
              type="button"
              aria-pressed={tab === i}
              onClick={() => setTab(i)}
              className={`flex-1 rounded-paper-day py-1.5 font-paper-title text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-paper-ink ${
                tab === i
                  ? "bg-paper-card text-paper-ink shadow-sm"
                  : "text-paper-soft hover:text-paper-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <PaperButton
          variant="line"
          size="sm"
          onClick={() => onChange(randomAvatar())}
          className="shrink-0"
        >
          🎲 아무렇게나
        </PaperButton>
      </div>
      <div className="space-y-4">
        {TABS[tab]?.axes.map((axis) => (
          <AxisOptions
            key={axis}
            axis={axis}
            value={value}
            onChange={onChange}
          />
        ))}
      </div>
    </div>
  );
}
