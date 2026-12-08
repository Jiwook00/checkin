import { useState } from "react";
import { DEFAULT_AVATAR, getArticleAvatar } from "../lib/avatar";
import type { AvatarConfig } from "../types";
import EmotionBlob from "./EmotionBlob";
import EmotionPicker from "./EmotionPicker";

interface FaceFieldProps {
  // null이면 아직 얼굴을 고르지 않은 글이다
  value: AvatarConfig | null;
  onChange: (avatar: AvatarConfig) => void;
}

// 고르는 중의 얼굴은 여기에만 두고, 완료를 눌러야 글 수정 폼에 반영한다
function FaceDialog({
  initial,
  onCancel,
  onDone,
}: {
  initial: AvatarConfig;
  onCancel: () => void;
  onDone: (avatar: AvatarConfig) => void;
}) {
  const [draft, setDraft] = useState(initial);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="이달의 얼굴 고르기"
        className="w-full max-w-md rounded-[12px] bg-canvas p-6 shadow-xl"
      >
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
            className="flex-1 rounded-[8px] border border-hairline py-2.5 text-sm font-medium text-body transition-colors hover:border-muted"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => onDone(draft)}
            className="flex-1 rounded-[8px] bg-primary py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-active"
          >
            완료
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FaceField({ value, onChange }: FaceFieldProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-[8px] border border-hairline px-3 py-2 text-left transition-colors hover:border-muted"
      >
        <EmotionBlob avatar={getArticleAvatar(value)} size={40} />
        <span className="flex-1">
          <span className="block text-sm font-medium text-body">
            이달의 얼굴
          </span>
          {!value && (
            <span className="block text-xs text-muted">
              아직 고르지 않았어요
            </span>
          )}
        </span>
        <span className="text-xs text-muted">
          {value ? "바꾸기" : "고르기"}
        </span>
      </button>

      {open && (
        <FaceDialog
          initial={value ?? DEFAULT_AVATAR}
          onCancel={() => setOpen(false)}
          onDone={(avatar) => {
            onChange(avatar);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
