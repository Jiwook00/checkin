import { useEffect, useRef, useState } from "react";
import MemberFace from "./MemberFace";
import PaperButton from "../paper/PaperButton";
import type { CssVars } from "../record/cssVars";
import type { AvatarConfig, VotePoll } from "../../types";

export interface VoteBannerFace {
  memberId: string;
  nickname: string;
  avatar: AvatarConfig;
  avatarUrl: string | null;
}

interface VoteBannerProps {
  // 모임 달. 배너 색이 된다
  year: number;
  month: number;
  status: VotePoll["status"];
  // "12월 3일(목)" 모양. 없으면 마감 문구를 보이지 않는다
  deadline: string | null;
  // 확정된 투표의 일시. date는 "12월 9일 (수)" 모양이고 날짜를 못 읽으면 null이다
  confirmed?: { date: string | null; time: string | null };
  // 투표 중에는 응답한 사람 수, 확정된 뒤에는 그 시간에 올 수 있는 사람 수
  responded: number;
  total: number;
  faces: VoteBannerFace[];
  // 넘기지 않으면 현황 보기가 없다
  onTally?: () => void;
  // 투표 중에만 넘긴다. 넘기지 않으면 ⋯ 메뉴가 없다
  onEdit?: () => void;
  // 관리자에게만 넘긴다
  onDelete?: () => void;
}

// 일정 수정·삭제를 모은 ⋯ 메뉴. 바깥을 누르거나 Esc로 닫힌다
function BannerMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setOpen(false);
      } else if (
        !(event.target instanceof Node) ||
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const item =
    "block w-full px-4 py-2.5 text-left font-paper-title text-sm font-medium hover:bg-paper-context";
  return (
    <div ref={root} className="relative">
      <PaperButton
        variant="onBanner"
        aria-label="일정 더 보기"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true" className="text-lg leading-none">
          ⋯
        </span>
      </PaperButton>
      {open && (
        <div
          role="menu"
          className="absolute top-full left-0 z-20 mt-1.5 w-32 overflow-hidden rounded-paper-field border border-paper-line bg-paper-card py-1 text-paper-ink shadow-lg md:right-0 md:left-auto"
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
          >
            수정
          </button>
          {onDelete && (
            <button
              type="button"
              role="menuitem"
              className={`${item} text-error`}
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
            >
              삭제
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// 투표하는 달의 색 바탕에 달 숫자, 마감, 투표 현황, 투표한 사람의 얼굴이 선다.
export default function VoteBanner({
  year,
  month,
  status,
  deadline,
  confirmed: confirmedAt,
  responded,
  total,
  faces,
  onTally,
  onEdit,
  onDelete,
}: VoteBannerProps) {
  const retroMonth = month === 1 ? 12 : month - 1;
  const retroYear = month === 1 ? year - 1 : year;
  const confirmed = status === "confirmed";
  return (
    <header
      data-testid="vote-banner"
      style={
        {
          "--mc": `var(--color-month-${month})`,
          "--on": `var(--color-month-${month}-ink)`,
        } as CssVars
      }
      className="relative mb-6 grid min-h-[190px] grid-cols-[auto_minmax(0,1fr)] items-start gap-x-[18px] overflow-hidden rounded-paper-banner bg-(--mc) px-[26px] pt-[22px] pb-16 text-(--on) md:h-[176px] md:min-h-0 md:grid-cols-[auto_minmax(0,1fr)_auto] md:pb-[22px]"
    >
      <p className="font-paper-display text-[80px] leading-[0.82] tracking-[-0.02em] md:text-[104px]">
        {month}
      </p>
      <div className="pt-1.5">
        <p className="text-[15px] leading-relaxed opacity-80">
          {`${retroYear}년 ${retroMonth}월 회고`}
        </p>
        <h1 className="mt-1 font-paper-title text-[21px] leading-tight font-bold tracking-[-0.02em] md:text-[26px]">
          {confirmed ? (
            <>
              <span>{confirmedAt?.date ?? "날짜 미정"}</span>{" "}
              <span className="whitespace-nowrap">
                {confirmedAt?.date && confirmedAt.time
                  ? `${confirmedAt.time} · 확정`
                  : "· 확정"}
              </span>
            </>
          ) : (
            `${month}월 모임 날을 고르고 있어요`
          )}
        </h1>
        {deadline && !confirmed && (
          <p className="mt-1.5 text-sm leading-relaxed opacity-80">
            {`${deadline}까지`}
          </p>
        )}
      </div>
      <div className="relative z-10 col-span-full mt-2.5 flex flex-wrap items-center gap-2 md:col-span-1 md:mt-0">
        <span className="rounded-paper-pill bg-[color-mix(in_srgb,var(--on)_18%,transparent)] px-3 py-2 font-paper-title text-[15px] leading-[1.3] font-semibold whitespace-nowrap tabular-nums">
          {`${responded}/${total}명 ${confirmed ? "참여" : "투표"}`}
        </span>
        {onTally && (
          <PaperButton variant="onBanner" onClick={onTally}>
            현황 보기
          </PaperButton>
        )}
        {onEdit && <BannerMenu onEdit={onEdit} onDelete={onDelete} />}
      </div>
      <div className="absolute right-[22px] -bottom-3.5 flex items-end">
        {faces.map((face) => (
          <span
            key={face.memberId}
            data-testid="vote-face"
            title={face.nickname}
            className="-ml-2.5 block first:ml-0"
          >
            <MemberFace
              avatar={face.avatar}
              avatarUrl={face.avatarUrl}
              name={face.nickname}
              size={62}
              className="block size-[46px] md:size-[62px]"
            />
          </span>
        ))}
      </div>
    </header>
  );
}
