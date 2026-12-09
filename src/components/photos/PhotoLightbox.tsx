import { useRef } from "react";
import PaperButton from "../paper/PaperButton";
import PaperDialog from "../paper/PaperDialog";

interface PhotoLightboxProps {
  src: string;
  index: number;
  count: number;
  onClose: () => void;
  onChange: (index: number) => void;
}

export default function PhotoLightbox({
  src,
  index,
  count,
  onClose,
  onChange,
}: PhotoLightboxProps) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);

  function move(step: -1 | 1) {
    const next = index + step;
    if (next >= 0 && next < count) onChange(next);
  }

  return (
    <PaperDialog
      open
      title="사진 크게 보기"
      variant="fullscreen"
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }}
    >
      <div
        role="status"
        className="pointer-events-none absolute inset-x-16 top-0 flex h-16 items-center justify-center text-sm tabular-nums"
      >
        {index + 1} / {count}
      </div>
      <div
        className="flex min-h-0 flex-1 touch-pan-y touch-pinch-zoom items-center justify-center"
        onPointerDown={(event) => {
          if (event.pointerType === "touch" && event.isPrimary) {
            start.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
            };
          }
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
        onPointerUp={(event) => {
          const origin = start.current;
          if (!origin || origin.id !== event.pointerId) return;
          start.current = null;
          const dx = event.clientX - origin.x;
          const dy = event.clientY - origin.y;
          if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
            move(dx < 0 ? 1 : -1);
          }
        }}
      >
        <img
          key={src}
          src={src}
          alt={`${index + 1}번째 사진`}
          draggable={false}
          className="max-h-full max-w-full rounded-paper-day object-contain motion-safe:animate-[photo-lightbox-in_160ms_ease-out]"
        />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4 pt-3">
        <PaperButton
          variant="onBanner"
          aria-label="이전 사진"
          aria-disabled={index === 0}
          onClick={() => move(-1)}
          className="aria-disabled:opacity-40"
        >
          <span aria-hidden className="text-lg leading-none">
            ←
          </span>
        </PaperButton>
        {count > 1 && (
          <p className="text-xs text-paper-white/75 md:hidden">밀어서 넘겨요</p>
        )}
        <PaperButton
          variant="onBanner"
          aria-label="다음 사진"
          aria-disabled={index === count - 1}
          onClick={() => move(1)}
          className="aria-disabled:opacity-40"
        >
          <span aria-hidden className="text-lg leading-none">
            →
          </span>
        </PaperButton>
      </div>
    </PaperDialog>
  );
}
