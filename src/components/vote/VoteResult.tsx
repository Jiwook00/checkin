import type { TallyItem, VotePoll } from "../../types";
import type { MemberInfo } from "../../lib/vote";
import { DEFAULT_FACE, type MemberFaceLook } from "../../lib/vote-faces";
import MemberFace from "./MemberFace";
import PaperButton from "../paper/PaperButton";
import DiscordEventStatus from "./DiscordEventStatus";

interface VoteResultProps {
  poll: VotePoll;
  confirmedTallyItem: TallyItem | undefined;
  memberNicknames: Record<string, MemberInfo>;
  // 프로필 사진이 없으면 감정 얼굴, 그것도 없으면 기본 얼굴이다
  faces?: Record<string, MemberFaceLook>;
  isAdmin: boolean;
  onCreateNext: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

// 확정 일시와 올 수 있는 사람은 배너가 보이고, 이 카드는 누가 오는지 이름과 뒤처리 버튼을 둔다
export default function VoteResult({
  poll,
  confirmedTallyItem,
  memberNicknames,
  faces = {},
  isAdmin,
  onCreateNext,
  onEdit,
  onDelete,
}: VoteResultProps) {
  return (
    <section className="mx-auto max-w-xl rounded-paper-card bg-paper-card p-5 shadow-[0_1px_0_rgb(0_0_0/0.06)] md:p-6">
      <p className="text-[13px] font-semibold text-paper-soft">일정 확정</p>
      {confirmedTallyItem && (
        <>
          <p className="mt-1 font-paper-title text-lg font-bold text-paper-ink">
            {confirmedTallyItem.count}명이 참여 가능한 날짜예요
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {Object.entries(memberNicknames)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([id, info]) => {
                const attending = confirmedTallyItem.voters.some(
                  (v) => v.memberId === id,
                );
                return (
                  <li
                    key={id}
                    data-attending={attending}
                    className={`flex items-center gap-1.5 rounded-paper-pill py-1 pr-3 pl-1 text-sm font-medium ${
                      attending
                        ? "bg-paper-context text-paper-ink"
                        : "text-paper-faint ring-1 ring-paper-line ring-inset"
                    }`}
                  >
                    <MemberFace
                      {...(faces[id] ?? DEFAULT_FACE)}
                      name={info.nickname}
                      size={28}
                      className={`block size-7 ${attending ? "" : "opacity-40"}`}
                    />
                    {info.nickname}
                  </li>
                );
              })}
          </ul>
        </>
      )}
      <div className="mt-6 flex flex-col gap-2">
        <PaperButton onClick={onCreateNext}>
          + 다음 회차 일정 만들기
        </PaperButton>
        <div className="flex gap-2">
          <PaperButton variant="line" className="flex-1" onClick={onEdit}>
            일정 수정
          </PaperButton>
          {isAdmin && (
            <PaperButton
              variant="line"
              className="flex-1 text-error"
              onClick={onDelete}
            >
              일정 삭제
            </PaperButton>
          )}
        </div>
      </div>
      {isAdmin && <DiscordEventStatus pollId={poll.id} />}
    </section>
  );
}
