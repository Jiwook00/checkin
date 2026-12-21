import { useRef, useState, type PointerEvent } from "react";
import type { VotePoll, VoteResponse } from "../../types";
import type { MemberInfo } from "../../lib/vote";
import { clockTime } from "../../lib/calendar-date";
import { voteDateInfo } from "../../lib/vote-dates";
import {
  applyDrag,
  hourCounts,
  hourName,
  hourRange,
  hoursOn,
  rangeLabel,
  splitVoters,
} from "../../lib/vote-time";
import MemberAvatar from "../MemberAvatar";
import PaperButton from "../paper/PaperButton";

interface Props {
  poll: VotePoll;
  /** 시간만 고르는 날짜 (YYYY-MM-DD) */
  date: string;
  memberId: string;
  /** 투표한 사람 줄에 서는 멤버 전체, 보여 줄 순서대로 */
  memberIds: string[];
  members: Record<string, MemberInfo>;
  /** 이 투표의 모든 응답 (내 응답 포함) */
  responses: VoteResponse[];
  /** 고른 시간을 보낸다. 돌려받은 오류는 화면에 띄운다. 보낸 뒤 응답을 다시 읽는 일은 호출한 쪽이 한다 */
  onSend: (hours: number[]) => Promise<{ error: string | null }>;
}

const sameHours = (a: number[], b: Set<number>) =>
  a.length === b.size && a.every((h) => b.has(h));

/**
 * 날짜 하나의 시간 고르기. 체크아웃 마지막 장(#332)이 가져다 쓰는 독립 부품이다.
 * 기존 /vote 화면에는 붙이지 않는다. 지금은 개발용 `/dev/vote-time`에서만 볼 수 있다.
 * 칸 위의 손짓은 `touch-none`과 `data-gesture-ignore`로 스크롤·장 넘김에서 떼어 놓는다
 */
export default function VoteTimePicker({
  poll,
  date,
  memberId,
  memberIds,
  members,
  responses,
  onSend,
}: Props) {
  const info = voteDateInfo(date);
  const hours = hourRange(poll);
  const mine = responses.find((r) => r.member_id === memberId);
  const saved = [...hoursOn(mine, date)].sort((a, b) => a - b);
  const done = saved.length > 0;
  const readOnly = poll.status !== "open";

  const [sel, setSel] = useState(() => new Set(saved));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 그리기 상태: 켜는 중(true)/끄는 중(false), 마지막으로 지난 칸
  const drag = useRef<{ on: boolean; last: number } | null>(null);

  const counts = hourCounts(responses, date, hours);
  const { voted, pending } = splitVoters(memberIds, responses, date);
  const unchanged = sameHours(saved, sel);
  const shown = readOnly ? new Set(saved) : sel;

  const change = (next: Set<number>) => {
    setSel(next);
    setError(null);
  };

  const hourAt = (event: PointerEvent) => {
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const value = el?.closest<HTMLElement>("[data-hour]")?.dataset.hour;
    return value === undefined ? null : Number(value);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const hour = hourAt(event);
    if (hour === null) return;
    event.preventDefault();
    const on = !sel.has(hour);
    drag.current = { on, last: hour };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // 캡처하지 못해도 칸 위에서는 계속 그려진다
    }
    change(applyDrag(sel, on, hour, hour, hours));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const hour = hourAt(event);
    if (hour === null || hour === state.last) return;
    // 빨리 그어 칸을 건너뛰어도 사이 칸까지 같이 칠한다
    change(applyDrag(sel, state.on, state.last, hour, hours));
    state.last = hour;
  };

  const endDrag = () => {
    drag.current = null;
  };

  const send = async () => {
    setSending(true);
    setError(null);
    const { error: sendError } = await onSend([...sel].sort((a, b) => a - b));
    setSending(false);
    if (sendError) setError("보내지 못했어요. 다시 시도해주세요.");
  };

  const confirmedTime = clockTime(poll.confirmed_time);
  const confirmedHour = confirmedTime
    ? Number(confirmedTime.slice(0, 2))
    : null;

  return (
    <section
      aria-label={`${info?.month}월 ${info?.day}일 시간 고르기`}
      className="mb-6 rounded-paper-card bg-paper-card p-5 md:p-6"
    >
      <p className="text-[13px] text-paper-soft">{poll.year - 1}년 회고 모임</p>
      <p className="mt-1 font-paper-display text-[44px] leading-none font-bold text-paper-ink max-sm:text-[40px]">
        {info?.month}월 {info?.day}일
        <span className="ml-2 text-xl font-semibold text-paper-soft">
          {info?.dayName}요일
        </span>
      </p>
      <p className="mt-3 flex items-center gap-2 text-[13px] text-paper-soft">
        <span className="rounded-paper-pill bg-paper-ink px-2 py-0.5 text-xs font-semibold text-paper-white">
          날짜 확정
        </span>
        가장 많이 고른 날로 정해졌어요
      </p>
      {poll.status === "confirmed" && confirmedHour !== null && (
        <p className="mt-4 font-paper-display text-2xl font-bold text-paper-ink">
          오후 {hourName(confirmedHour)} 확정
        </p>
      )}

      <h2 className="mt-6 font-paper-title text-lg font-bold text-paper-ink">
        {readOnly ? "내가 고른 시간" : "몇 시에 올 수 있어요?"}
      </h2>
      {!readOnly && (
        <p className="mt-1 text-[13px] text-paper-soft">
          가능한 시간을 모두 골라 주세요. 손가락으로 쭉 그어도 돼요.
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <span className="w-4 shrink-0 text-center text-xs leading-tight text-paper-soft">
          오<br />후
        </span>
        <div
          data-gesture-ignore
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="grid min-w-0 flex-1 touch-none select-none overflow-hidden rounded-paper-card border border-paper-ink"
          style={{ gridTemplateColumns: `repeat(${hours.length}, 1fr)` }}
        >
          {hours.map((hour) => {
            const on = shown.has(hour);
            return (
              <button
                key={hour}
                type="button"
                data-hour={hour}
                aria-pressed={on}
                disabled={readOnly}
                // 키보드(Enter·Space)로 누를 때만 여기서 바꾼다. 손가락·마우스는 pointerdown이 먼저 바꿨다
                onClick={(event) => {
                  if (event.detail === 0)
                    change(applyDrag(sel, !sel.has(hour), hour, hour, hours));
                }}
                className={`flex min-h-[84px] touch-none flex-col items-center justify-center gap-1 border-l border-paper-line first:border-l-0 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-paper-card disabled:cursor-default ${
                  on
                    ? "bg-paper-ink text-paper-white"
                    : "bg-paper-white text-paper-ink"
                }`}
              >
                <b className="font-paper-display text-xl leading-none max-sm:text-lg">
                  {hourName(hour)}
                </b>
                <small className="text-[11px] opacity-70">
                  {counts[hour] ?? 0}명
                </small>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="font-paper-title text-[15px] font-semibold text-paper-ink">
          {rangeLabel([...shown])}
        </span>
        {!readOnly && (
          <PaperButton
            variant="line"
            size="sm"
            onClick={() =>
              change(sel.size === hours.length ? new Set() : new Set(hours))
            }
          >
            {sel.size === hours.length ? "모두 지우기" : "전체 선택"}
          </PaperButton>
        )}
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between text-[13px]">
          <b className="font-paper-title text-paper-ink">
            투표한 사람 {voted.length}명
          </b>
          <span className="text-paper-soft">아직 {pending.length}명</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {voted.map((id) => (
            // 프로필 사진이 있어도 이 줄은 이름 첫 글자 동그라미로 통일한다
            <MemberAvatar
              key={id}
              memberId={id}
              name={members[id]?.nickname ?? "알 수 없음"}
              avatarUrl={null}
              size={32}
            />
          ))}
          {pending.map((id) => {
            const name = members[id]?.nickname ?? "알 수 없음";
            return (
              <span
                key={id}
                title={name}
                className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-paper-faint text-xs font-bold text-paper-faint"
              >
                {name[0]}
              </span>
            );
          })}
        </div>
      </div>

      {!readOnly && (
        <>
          <PaperButton
            className="mt-4 w-full"
            variant={done && unchanged ? "line" : "ink"}
            disabled={sending || (done ? unchanged : sel.size === 0)}
            onClick={() => void send()}
          >
            {sending
              ? "보내는 중..."
              : done && unchanged
                ? "투표했어요"
                : done
                  ? "바꾼 시간 보내기"
                  : "시간 보내기"}
          </PaperButton>
          {error && (
            <p role="alert" className="mt-2 text-[13px] text-error">
              {error}
            </p>
          )}
          <p className="mt-2 text-xs text-paper-soft">
            {done && unchanged
              ? `고른 시간: ${rangeLabel(saved)} · 바꾸면 다시 보낼 수 있어요`
              : done
                ? `보내면 내 응답의 ${info?.month}월 ${info?.day}일 시간만 바뀌어요`
                : "시간 옆 숫자는 그 시간을 고른 사람 수예요."}
          </p>
        </>
      )}
    </section>
  );
}
