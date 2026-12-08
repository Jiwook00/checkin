import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import EmotionBlob from "../components/EmotionBlob";
import EmotionPicker from "../components/EmotionPicker";
import type { AvatarConfig } from "../types";

// /dev/face-edit — 글 수정 화면에서 얼굴을 바꾸는 두 가지 방식 (#211)

type Variant = "popup" | "inline";
type Screen = "url" | "written";

const SAVED: AvatarConfig = {
  color: "teal",
  shape: "cloud",
  eyes: "happy",
  nose: "none",
  mouth: "grin",
  cheeks: "blush",
  extra: "sprout",
};

interface FaceFieldProps {
  variant: Variant;
  value: AvatarConfig;
  onChange: (v: AvatarConfig) => void;
  initialOpen: boolean;
}

// A. 얼굴을 누르면 등록할 때와 같은 창이 뜬다. 완료를 눌러야 반영된다
function PopupPicker({
  value,
  onCancel,
  onDone,
}: {
  value: AvatarConfig;
  onCancel: () => void;
  onDone: (v: AvatarConfig) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-[12px] bg-canvas p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-bold text-ink">
          이번 달 나의 감정은?
        </h2>
        <div className="flex justify-center border-b border-hairline pb-4">
          <EmotionBlob avatar={draft} size={72} />
        </div>
        <div className="max-h-[300px] overflow-y-auto">
          <EmotionPicker value={draft} onChange={setDraft} />
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-[8px] border border-hairline py-2.5 text-sm font-medium text-body"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => onDone(draft)}
            className="flex-1 rounded-[8px] bg-primary py-2.5 text-sm font-medium text-on-primary"
          >
            완료
          </button>
        </div>
      </div>
    </div>
  );
}

function FaceField({ variant, value, onChange, initialOpen }: FaceFieldProps) {
  const [open, setOpen] = useState(initialOpen);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-[8px] border border-hairline px-3 py-2 text-left hover:border-muted"
      >
        <EmotionBlob avatar={value} size={40} />
        <span className="flex-1 text-sm font-medium text-body">
          이달의 얼굴
        </span>
        <span className="text-xs text-muted">
          {variant === "inline" && open ? "접기 ▴" : "바꾸기"}
          {variant === "inline" && !open && " ▾"}
        </span>
      </button>

      {variant === "inline" && open && (
        // B. 폼 안에서 펼쳐진다. 고르는 즉시 위 얼굴이 바뀐다
        <div className="mt-2 max-h-[320px] overflow-y-auto rounded-[8px] border border-hairline bg-canvas px-3 pb-3">
          <EmotionPicker value={value} onChange={onChange} />
        </div>
      )}

      {variant === "popup" && open && (
        <PopupPicker
          value={value}
          onCancel={() => setOpen(false)}
          onDone={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

const INPUT =
  "w-full rounded-[8px] border border-hairline px-3 py-2 text-sm focus:border-ink focus:outline-none";

function UrlEditModal(props: Omit<FaceFieldProps, "value" | "onChange">) {
  const [face, setFace] = useState(SAVED);
  return (
    <div className="flex min-h-[calc(100vh-52px)] items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-[12px] bg-canvas p-6 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">회고 글 수정</h2>
          <span className="text-muted">&times;</span>
        </div>
        <div className="space-y-4">
          <label className="block text-sm font-medium text-body">
            제목 <span className="text-error">*</span>
            <input
              defaultValue="11월 회고: 읽은 책 정리"
              className={`mt-1 font-normal ${INPUT}`}
            />
          </label>
          <label className="block text-sm font-medium text-body">
            회차 <span className="text-error">*</span>
            <input
              defaultValue="2026-11"
              className={`mt-1 font-normal ${INPUT}`}
            />
          </label>
          <FaceField {...props} value={face} onChange={setFace} />
          <button
            type="button"
            className="w-full rounded-[8px] bg-primary py-2.5 text-sm font-medium text-on-primary"
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

function WrittenEditPage(props: Omit<FaceFieldProps, "value" | "onChange">) {
  const [face, setFace] = useState(SAVED);
  return (
    <div className="min-h-[calc(100vh-52px)] bg-canvas">
      <div className="flex items-center border-b border-hairline px-4 py-3">
        <span className="text-sm text-muted">← 뒤로</span>
        <div className="flex-1" />
        <span className="rounded-[8px] bg-primary px-4 py-1.5 text-sm font-medium text-on-primary">
          수정 완료
        </span>
      </div>
      <div className="mx-auto max-w-2xl px-4 pb-20">
        <input
          defaultValue="11월 회고: 배포까지 갔다"
          className="mt-8 w-full border-none bg-transparent text-2xl font-bold text-ink focus:outline-none"
        />
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs text-muted">회차</span>
          <span className="rounded border border-hairline bg-surface-card px-2 py-0.5 text-xs text-body">
            2026-11
          </span>
        </div>
        <div className="mt-4">
          <FaceField {...props} value={face} onChange={setFace} />
        </div>
        <div className="mt-6 rounded-[8px] border border-hairline bg-surface-card px-3 py-2 text-sm text-body">
          <b>B</b> &nbsp; <i>I</i> &nbsp; <u>U</u> &nbsp; H1 &nbsp; H2 &nbsp; •
          목록 &nbsp; 링크 &nbsp; 이미지
        </div>
        <div className="mt-4 min-h-[300px] space-y-3 rounded-[8px] border border-hairline p-4 text-sm leading-7 text-body">
          <p className="font-bold">한 일</p>
          <p>첫 배포를 했다. 피드백 세 건을 반영했다.</p>
          <p className="font-bold">다음 달</p>
          <p>테스트를 붙인다.</p>
        </div>
      </div>
    </div>
  );
}

function Segment<T extends string>({
  options,
  value,
  onChange,
}: {
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-1 rounded-full bg-surface-strong p-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${
            value === v ? "bg-primary text-on-primary" : "text-muted"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function FaceEdit() {
  const [params, setParams] = useSearchParams();
  const variant: Variant = params.get("v") === "inline" ? "inline" : "popup";
  const screen: Screen = params.get("screen") === "written" ? "written" : "url";
  const initialOpen = params.get("open") === "1";
  const props = { variant, initialOpen };

  return (
    <div>
      <div className="sticky top-0 z-[60] flex h-[52px] items-center justify-center gap-2 border-b border-hairline bg-canvas px-2">
        <Segment<Variant>
          value={variant}
          onChange={(v) => setParams({ v, screen })}
          options={[
            ["popup", "A 창으로"],
            ["inline", "B 펼치기"],
          ]}
        />
        <Segment<Screen>
          value={screen}
          onChange={(s) => setParams({ v: variant, screen: s })}
          options={[
            ["url", "링크 글"],
            ["written", "직접 쓴 글"],
          ]}
        />
      </div>
      {screen === "url" ? (
        <UrlEditModal key={variant} {...props} />
      ) : (
        <WrittenEditPage key={variant} {...props} />
      )}
    </div>
  );
}
