import { useCallback, useState, type ReactNode } from "react";
import { DemoGuardContext } from "../hooks/useDemoGuard";
import PaperButton from "./paper/PaperButton";
import { paperButtonClass } from "./paper/paper-button";
import PaperDialog from "./paper/PaperDialog";

export default function DemoGuardProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const guard = useCallback(() => {
    setOpen(true);
    return true;
  }, []);
  const close = () => setOpen(false);

  return (
    <DemoGuardContext.Provider value={guard}>
      {children}
      <PaperDialog
        open={open}
        onClose={close}
        title="멤버만 쓸 수 있어요"
        onKeyDown={(event) => event.stopPropagation()}
      >
        <p className="mb-5 break-keep text-sm leading-relaxed text-paper-soft">
          둘러보기에서는 읽기만 할 수 있어요. 멤버로 로그인하면 글을 쓰거나
          투표할 수 있어요.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="/" className={paperButtonClass("ink", "md")}>
            로그인 화면으로
          </a>
          <PaperButton variant="line" onClick={close}>
            계속 둘러보기
          </PaperButton>
        </div>
      </PaperDialog>
    </DemoGuardContext.Provider>
  );
}
