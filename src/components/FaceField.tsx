import { useState } from "react";
import { DEFAULT_AVATAR, getArticleAvatar } from "../lib/avatar";
import type { AvatarConfig } from "../types";
import EmotionBlob from "./EmotionBlob";
import EmotionPicker from "./EmotionPicker";
import PaperButton from "./paper/PaperButton";
import PaperDialog from "./paper/PaperDialog";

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
    <PaperDialog open onClose={onCancel} title="이달의 얼굴 고르기">
      <div className="flex flex-col items-center gap-2 border-b border-paper-line pb-4">
        <EmotionBlob avatar={draft} size={72} />
        <p className="text-[13px] text-paper-soft">이번 달 나의 감정은?</p>
      </div>
      <div className="max-h-[300px] overflow-y-auto">
        <EmotionPicker value={draft} onChange={setDraft} />
      </div>
      <div className="mt-4 flex gap-2">
        <PaperButton variant="line" onClick={onCancel} className="flex-1">
          취소
        </PaperButton>
        <PaperButton onClick={() => onDone(draft)} className="flex-1">
          완료
        </PaperButton>
      </div>
    </PaperDialog>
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
        className="flex w-full items-center gap-3 rounded-paper-field border border-paper-line bg-paper-card px-3.5 py-2.5 text-left transition-colors hover:border-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
      >
        <EmotionBlob avatar={getArticleAvatar(value)} size={40} />
        <span className="flex-1">
          <span className="block font-paper-title text-sm font-semibold">
            이달의 얼굴
          </span>
          {!value && (
            <span className="block text-[13px] text-paper-soft">
              아직 고르지 않았어요
            </span>
          )}
        </span>
        <span className="text-[13px] text-paper-soft">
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
