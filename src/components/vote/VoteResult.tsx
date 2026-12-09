import type { TallyItem, VotePoll } from "../../types";
import type { MemberInfo } from "../../lib/vote";
import { clockTime } from "../../lib/calendar-date";
import { voteDateInfo } from "../../lib/vote-dates";
import MemberAvatar from "../MemberAvatar";
import DiscordEventStatus from "./DiscordEventStatus";

interface VoteResultProps {
  poll: VotePoll;
  confirmedTallyItem: TallyItem | undefined;
  memberNicknames: Record<string, MemberInfo>;
  isAdmin: boolean;
  onCreateNext: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function VoteResult({
  poll,
  confirmedTallyItem,
  memberNicknames,
  isAdmin,
  onCreateNext,
  onEdit,
  onDelete,
}: VoteResultProps) {
  const date = voteDateInfo(poll.confirmed_date);
  const time =
    clockTime(poll.confirmed_time) ??
    confirmedTallyItem?.time ??
    clockTime(poll.time_weekday) ??
    clockTime(poll.time_start);
  return (
    <div className="text-center">
      <div className="bg-canvas rounded-[12px] border border-emerald-200 p-8 max-w-sm md:max-w-md mx-auto">
        <div className="text-4xl mb-4">📆</div>
        <p className="text-xs font-semibold text-emerald-600 uppercase tracking-widest mb-2">
          일정 확정
        </p>
        <p className="text-2xl font-black text-ink mb-1">
          {date
            ? `${date.month}월 ${date.day}일 (${date.dayName})`
            : "날짜 미정"}
        </p>
        {date && time && (
          <p className="text-lg font-bold text-body mb-4">{time} 시작</p>
        )}
        {confirmedTallyItem && (
          <>
            <p className="text-sm text-muted mb-3">
              {confirmedTallyItem.count}명이 참여 가능한 날짜예요
            </p>
            <div className="flex justify-center gap-2 flex-wrap">
              {Object.entries(memberNicknames)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([id, info]) => {
                  const attending = confirmedTallyItem.voters.some(
                    (v) => v.memberId === id,
                  );
                  return (
                    <MemberAvatar
                      key={id}
                      memberId={id}
                      name={info.nickname}
                      avatarUrl={info.avatarUrl}
                      size={36}
                      ringClass="ring-1"
                      colorOverride={
                        attending
                          ? undefined
                          : "bg-surface-card text-muted-soft ring-hairline"
                      }
                    />
                  );
                })}
            </div>
          </>
        )}
        <div className="flex flex-col gap-2 mt-6">
          <button
            onClick={onCreateNext}
            className="w-full bg-primary text-on-primary rounded-[8px] py-2.5 text-sm font-semibold hover:bg-primary-active transition-colors"
          >
            + 다음 회차 일정 만들기
          </button>
          <div className="flex gap-2">
            <button
              onClick={onEdit}
              className="flex-1 border border-hairline text-body rounded-[8px] py-2 text-xs font-medium hover:border-muted hover:text-ink transition-colors"
            >
              일정 수정
            </button>
            {isAdmin && (
              <button
                onClick={onDelete}
                className="flex-1 border border-hairline text-muted rounded-[8px] py-2 text-xs font-medium hover:border-red-200 hover:text-red-500 transition-colors"
              >
                일정 삭제
              </button>
            )}
          </div>
        </div>
        {isAdmin && <DiscordEventStatus pollId={poll.id} />}
      </div>
    </div>
  );
}
