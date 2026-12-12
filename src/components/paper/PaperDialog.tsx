import {
  useEffect,
  useId,
  useRef,
  type KeyboardEventHandler,
  type ReactNode,
} from "react";
import PaperButton from "./PaperButton";

interface PaperDialogProps {
  open: boolean;
  /** Esc·바깥 누르기·닫기 버튼 모두 여기로 온다 */
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  variant?: "sheet" | "fullscreen";
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
}

/**
 * 네이티브 `<dialog>` 모달. 데스크톱은 가운데 카드, 폰(md 미만)은 아래에서 올라오는 시트다.
 * 닫히면 브라우저가 연 버튼으로 포커스를 돌려준다.
 */
export default function PaperDialog({
  open,
  onClose,
  title,
  children,
  variant = "sheet",
  onKeyDown,
}: PaperDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const openRef = useRef(open);
  const onCloseRef = useRef(onClose);
  const pressedBackdrop = useRef(false);
  const fullscreen = variant === "fullscreen";

  useEffect(() => {
    openRef.current = open;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // 닫힘 이벤트가 도착하기 전에 다시 열린 모달은 그대로 둔다.
    const handleClose = () => {
      if (!dialog.open && openRef.current) onCloseRef.current();
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === ref.current;
      }}
      onClick={(event) => {
        // 안쪽에서 눌러 바깥에서 뗀 드래그는 닫지 않는다
        if (pressedBackdrop.current && event.target === ref.current)
          ref.current.close();
      }}
      className={
        fullscreen
          ? "h-dvh max-h-none w-full max-w-none overflow-hidden overscroll-none bg-paper-ink text-paper-white open:flex open:flex-col"
          : "m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-paper-reader bg-paper-card text-paper-ink shadow-xl backdrop:bg-paper-ink/45 open:flex open:flex-col max-md:mb-0 max-md:w-full max-md:max-w-none max-md:rounded-b-none max-md:motion-safe:animate-[paper-sheet-up_200ms_ease-out]"
      }
    >
      <div
        className={
          fullscreen
            ? "flex h-16 shrink-0 items-center px-4 md:px-8"
            : "flex items-center justify-between gap-3 px-6 pt-5 pb-4"
        }
      >
        <h2
          id={titleId}
          className={
            fullscreen
              ? "sr-only"
              : "font-paper-title text-lg font-bold tracking-[-0.01em]"
          }
        >
          {title}
        </h2>
        {fullscreen ? (
          <PaperButton
            variant="onBanner"
            aria-label="닫기"
            onClick={() => ref.current?.close()}
          >
            <span aria-hidden className="text-xl leading-none">
              &times;
            </span>
          </PaperButton>
        ) : (
          <button
            type="button"
            aria-label="닫기"
            onClick={() => ref.current?.close()}
            className="-mr-2 grid size-9 place-items-center rounded-full text-xl leading-none text-paper-soft transition-colors hover:bg-paper-context hover:text-paper-ink focus-visible:outline-2 focus-visible:outline-paper-ink"
          >
            &times;
          </button>
        )}
      </div>
      <div
        className={
          fullscreen
            ? "flex min-h-0 flex-1 flex-col px-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8"
            : "min-h-0 overflow-y-auto px-6 pb-6 max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        }
      >
        {open && children}
      </div>
    </dialog>
  );
}
