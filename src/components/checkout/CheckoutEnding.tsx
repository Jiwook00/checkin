import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { appNow } from "../../lib/clock";
import { getRecordToday } from "../../lib/record";
import { getInactivePollForMonth, hasMemberVoted } from "../../lib/vote";
import { buildVoteDates, voteDateInfo } from "../../lib/vote-dates";
import type { VotePoll } from "../../types";
import PaperButton from "../paper/PaperButton";
import { paperButtonClass } from "../paper/paper-button";
import "./checkout-ending.css";

const year = 2027;
const month = 1;

type EndingProps = {
  activePoll: VotePoll | null | "error" | undefined;
  memberId: string;
};

export default function CheckoutEnding(props: EndingProps) {
  const [turned, setTurned] = useState(false);
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (!turned) return;
    heading.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }, [turned]);

  return (
    <section
      ref={section}
      aria-labelledby="checkout-ending-title"
      data-turned={turned}
      className="checkout-ending flex scroll-mt-[env(safe-area-inset-top)] flex-col items-center gap-4 border-t-2 border-paper-ink pt-8 text-center lg:gap-5 lg:pt-12"
    >
      {turned ? (
        <>
          <div
            aria-hidden="true"
            className="checkout-ending-calendar flex aspect-[3/4] w-[132px] flex-col justify-between rounded-paper-field bg-month-1 p-3 text-left text-month-1-ink lg:w-[220px] lg:rounded-paper-card lg:p-5"
          >
            <span className="text-xs font-bold lg:text-sm">{year}</span>
            <span className="font-paper-display text-[64px] leading-none lg:text-[96px]">
              {month}
            </span>
          </div>
          <h2
            ref={heading}
            tabIndex={-1}
            id="checkout-ending-title"
            className="checkout-ending-heading text-[21px] font-black outline-none lg:text-2xl"
          >
            {year}년 {month}월, 다시 체크인
          </h2>
          <CheckoutInvitation {...props} />
        </>
      ) : (
        <>
          <h2
            id="checkout-ending-title"
            className="text-xl font-black lg:text-2xl"
          >
            2026년의 마지막 장이에요
          </h2>
          <PaperButton
            className="h-[52px] px-7 text-base"
            onClick={() => setTurned(true)}
          >
            다음 장 넘기기
          </PaperButton>
        </>
      )}
    </section>
  );
}

type Invitation =
  | { kind: "open"; poll: VotePoll; voted: boolean }
  | { kind: "closed"; poll: VotePoll };

function CheckoutInvitation({ activePoll, memberId }: EndingProps) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);

  useEffect(() => {
    if (activePoll === undefined || activePoll === "error") return;
    const request = new AbortController();

    const load = async (): Promise<Invitation | null> => {
      const poll =
        activePoll && activePoll.year === year && activePoll.month === month
          ? activePoll
          : await getInactivePollForMonth(year, month, request.signal);
      if (!poll) return null;

      // 서울 기준 마감일 당일까지 투표 링크를 표시한다.
      const today = getRecordToday(appNow());
      if (
        poll.status !== "open" ||
        poll.confirmed_date ||
        (poll.vote_deadline && today > poll.vote_deadline)
      ) {
        return { kind: "closed", poll };
      }
      const voted = await hasMemberVoted(poll.id, memberId, request.signal);
      return { kind: "open", poll, voted };
    };

    void load()
      .catch(() => null)
      .then((next) => {
        if (!request.signal.aborted) setInvitation(next);
      });
    return () => request.abort();
  }, [activePoll, memberId]);

  if (!invitation || activePoll === "error") return null;

  const { poll } = invitation;
  const offline = poll.type === "offline";
  const confirmed = voteDateInfo(poll.confirmed_date);
  const hasDinner = offline && poll.location?.includes("회식");

  return (
    <div className="checkout-invitation relative mt-7 flex w-full max-w-[640px] flex-col gap-3.5 rounded-paper-reader border border-paper-line bg-paper-card px-5 pt-6 pb-5 text-left [overflow-wrap:anywhere] lg:gap-5 lg:rounded-paper-banner lg:p-8">
      {offline && <InvitationMascot hasDinner={Boolean(hasDinner)} />}
      <p className="text-xs font-bold tracking-widest text-month-12 lg:text-[13px]">
        INVITATION · {offline ? "오프라인" : "온라인"}
      </p>
      <h3 className="text-2xl leading-snug font-black lg:text-[28px]">
        {invitation.kind === "open" ? (
          <>
            올해 회고는
            <br />
            {offline ? "얼굴 보고 해요" : "온라인에서 만나요"}
          </>
        ) : confirmed ? (
          <>
            {confirmed.month}월 {confirmed.day}일, 다시 체크인
          </>
        ) : (
          "투표가 마감됐어요"
        )}
      </h3>
      {poll.location && (
        <p className="text-sm text-paper-soft lg:text-[15px]">
          {poll.location}
        </p>
      )}
      {invitation.kind === "open" && <OpenInvitation invitation={invitation} />}
      {invitation.kind === "closed" && !confirmed && (
        <p className="text-sm text-paper-soft lg:text-[15px]">
          날짜를 정하는 중이에요
        </p>
      )}
    </div>
  );
}

function OpenInvitation({
  invitation: { poll, voted },
}: {
  invitation: Extract<Invitation, { kind: "open" }>;
}) {
  const candidates = buildVoteDates(poll.date_from, poll.date_to, poll.dates);
  const deadline = voteDateInfo(poll.vote_deadline);
  const days = deadline
    ? Math.round(
        (Date.parse(deadline.date) - Date.parse(getRecordToday(appNow()))) /
          86_400_000,
      )
    : null;

  return (
    <>
      <ul
        aria-label="후보 날짜"
        className="flex list-none flex-wrap gap-1.5 lg:gap-2.5"
      >
        {candidates.map(({ date, month, day, dayName }) => (
          <li
            key={date}
            className="rounded-paper-day bg-month-1 px-3 py-2 text-sm font-bold text-month-1-ink lg:rounded-paper-field lg:px-4 lg:py-2.5 lg:text-[15px]"
          >
            <time dateTime={date}>
              <span className="hidden lg:inline">
                {month}월 {day}일 {dayName}
              </span>
              <span className="lg:hidden">
                {month}/{day} {dayName}
              </span>
            </time>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3 border-t border-dashed border-paper-line pt-2 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        {deadline && (
          <p className="text-[13px] text-paper-soft lg:text-sm">
            투표 마감{" "}
            <time dateTime={deadline.date}>
              {deadline.month}월 {deadline.day}일
            </time>
            {days !== null && days >= 0 && (
              <>
                {" "}
                ·{" "}
                <b className="text-month-12">
                  {days === 0 ? "D-day" : `D-${days}`}
                </b>
              </>
            )}
          </p>
        )}
        <Link
          to="/vote"
          className={`${paperButtonClass()} h-[54px] w-full text-base lg:h-[52px] lg:w-auto lg:px-6`}
        >
          {voted ? "투표했어요 · 바꾸러 가기" : "날짜 투표하러 가기"}
        </Link>
      </div>
    </>
  );
}

function InvitationMascot({ hasDinner }: { hasDinner: boolean }) {
  return (
    <div className="absolute right-3 -top-11 flex items-end gap-1.5 lg:right-4 lg:-top-15">
      {hasDinner && (
        <p className="mb-8 rounded-paper-field rounded-br-xs bg-paper-ink px-2.5 py-1.5 text-xs font-bold text-paper-white lg:mb-11 lg:px-3 lg:py-2 lg:text-[13px]">
          회식도 있어요
        </p>
      )}
      <svg
        aria-hidden="true"
        viewBox="0 0 84 84"
        className="checkout-invitation-wink size-16 text-paper-ink lg:size-[84px]"
      >
        <circle
          cx="42"
          cy="42"
          r="38"
          className="fill-emo-yellow"
          stroke="currentColor"
          strokeWidth="3"
        />
        <circle cx="29" cy="37" r="4.5" fill="currentColor" />
        <path
          d="M49 38q6-6 12 0M32 54q10 9 20 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <g className="fill-emo-pink">
          <ellipse cx="22" cy="51" rx="6" ry="3.5" />
          <ellipse cx="62" cy="51" rx="6" ry="3.5" />
        </g>
      </svg>
    </div>
  );
}
