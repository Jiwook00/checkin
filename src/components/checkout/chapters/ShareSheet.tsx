import { useState } from "react";
import { createPortal } from "react-dom";
import PaperDialog from "../../paper/PaperDialog";

const FILE_NAME = "checkout-2026.png";

async function toFile(image: string) {
  const blob = await (await fetch(image)).blob();
  return new File([blob], FILE_NAME, { type: "image/png" });
}

/**
 * 만든 공유 이미지를 띄우는 시트 (#369). 카카오톡 안 브라우저는 내려받기가 불안정해서
 * 이미지를 길게 눌러 저장하게 하고, 파일 공유가 되는 브라우저면 공유 버튼을 더한다.
 * 장 넘김 손짓이 시트에서 시작하지 않도록 `data-gesture-ignore` 안에 둔다.
 */
export default function ShareSheet({
  image,
  onClose,
}: {
  image: string;
  onClose: () => void;
}) {
  const [canShare] = useState(
    () =>
      typeof navigator.canShare === "function" &&
      navigator.canShare({
        files: [new File([], FILE_NAME, { type: "image/png" })],
      }),
  );
  const share = async () => {
    try {
      await navigator.share({ files: [await toFile(image)] });
    } catch {
      // 취소하거나 안 되면 길게 눌러 저장이 남아 있다
    }
  };

  return createPortal(
    <div data-gesture-ignore onKeyDown={(e) => e.stopPropagation()}>
      <PaperDialog open onClose={onClose} title="공유 이미지">
        <img
          src={image}
          width={1080}
          height={1350}
          alt="2026 체크아웃 한 장 요약"
          className="mx-auto h-auto max-h-[60dvh] w-auto rounded-paper-field border border-paper-line select-auto [-webkit-touch-callout:default]"
        />
        <p className="mt-3 text-center text-sm text-paper-soft">
          이미지를 길게 눌러 저장하세요
        </p>
        <div className="mt-3 flex gap-2">
          {canShare && (
            <button
              type="button"
              onClick={() => void share()}
              className="h-11 flex-1 rounded-paper-pill bg-paper-ink text-sm font-bold text-paper-white"
            >
              공유하기
            </button>
          )}
          <a
            href={image}
            download={FILE_NAME}
            className="flex h-11 flex-1 items-center justify-center rounded-paper-pill border border-paper-ink text-sm font-bold"
          >
            내려받기
          </a>
        </div>
      </PaperDialog>
    </div>,
    document.body,
  );
}
