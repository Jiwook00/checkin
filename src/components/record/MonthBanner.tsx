import { Link } from "react-router-dom";
import EmotionBlob from "../EmotionBlob";
import { getArticleAvatar } from "../../lib/avatar";
import { getRecordReviewPeriod } from "../../lib/record";
import { recordPath } from "../../lib/record-route";
import type { Retrospective } from "../../types";

const ENGLISH_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface MonthBannerProps {
  month: string;
  articles: Retrospective[];
  highlightedAuthor: string | null;
  allFacesUp: boolean;
  selectedId?: string;
  onHighlight: (author: string | null) => void;
  // 다가오는 모임이면 D-day와 글 추가 버튼을 붙인다
  countdown: number | null;
  onAddClick: () => void;
  allowAdd: boolean;
  // 날짜를 정하는 중인 달(#190): 열린 투표가 있으면 "open", 없으면 "none", 아니면 null
  vote: "open" | "none" | null;
  isAdmin: boolean;
}

function BannerFace({
  article,
  href,
  up,
  selected,
  dimmed,
  onHighlight,
}: {
  article: Retrospective;
  href: string;
  up: boolean;
  selected: boolean;
  dimmed: boolean;
  onHighlight: (author: string | null) => void;
}) {
  const nickname = article.checkin_members?.nickname ?? "알 수 없음";
  return (
    <Link
      to={href}
      aria-label={`${nickname}의 글 열기`}
      aria-current={selected ? "page" : undefined}
      data-testid="banner-face"
      data-up={up}
      data-reading={selected}
      onMouseEnter={() => onHighlight(article.member_id)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(article.member_id)}
      onBlur={() => onHighlight(null)}
      className={`-ml-2.5 block rounded-full no-underline transition-[transform,opacity] duration-200 first:ml-0 focus-visible:outline-2 focus-visible:outline-(--on) motion-reduce:transition-none ${
        up ? "-translate-y-4 scale-105 motion-reduce:transform-none" : ""
      } ${selected ? "motion-safe:animate-[record-face-pop_280ms_ease-out]" : ""} ${dimmed ? "opacity-55" : ""}`}
    >
      <EmotionBlob
        avatar={getArticleAvatar(article.avatar)}
        size={62}
        outline
        className="block size-[46px] md:size-[62px]"
      />
    </Link>
  );
}

// 그달 색 바탕에 연·월, 제목, 쓴 사람 수와 쓴 사람 얼굴이 쪼르르 선다.
export default function MonthBanner({
  month,
  articles,
  highlightedAuthor,
  allFacesUp,
  selectedId,
  onHighlight,
  countdown,
  onAddClick,
  allowAdd,
  vote,
  isAdmin,
}: MonthBannerProps) {
  const monthNumber = Number(month.slice(5));
  const writers = new Set(articles.map((article) => article.member_id)).size;
  // 글을 읽는 중에는 마우스·포커스 강조를 따르지 않고 읽는 글의 얼굴만 올라온다
  const reading = !!selectedId;
  const active = reading || allFacesUp || highlightedAuthor !== null;
  return (
    <header
      data-testid="month-banner"
      className="relative grid min-h-[190px] grid-cols-[auto_minmax(0,1fr)] items-start gap-x-[18px] overflow-hidden rounded-paper-banner bg-(--mc) px-[26px] pt-[22px] pb-16 text-(--on) md:h-[176px] md:min-h-0 md:grid-cols-[auto_minmax(0,1fr)_auto] md:pb-[22px]"
    >
      <p className="font-paper-display text-[80px] leading-[0.82] tracking-[-0.02em] md:text-[104px]">
        {monthNumber}
      </p>
      <div className="pt-1.5">
        <p className="text-[15px] leading-relaxed opacity-80">
          {ENGLISH_MONTHS[monthNumber - 1]} {month.slice(0, 4)}
        </p>
        <h1 className="mt-1 font-paper-title text-[21px] leading-tight font-bold tracking-[-0.02em] md:text-[26px]">
          {getRecordReviewPeriod(month)}을 돌아보는 날
        </h1>
        {vote !== null ? (
          <p className="mt-1.5 text-sm leading-relaxed opacity-80">
            날짜를 정하는 중이에요
          </p>
        ) : (
          countdown === null && (
            <p className="mt-1.5 text-sm leading-relaxed opacity-80">
              {writers}명이 썼어요
            </p>
          )
        )}
      </div>
      {allowAdd && (
        <div className="relative z-10 col-span-full mt-2.5 flex items-center gap-2 md:col-span-1 md:mt-0">
          {countdown !== null && (
            <span className="rounded-paper-pill bg-[color-mix(in_srgb,var(--on)_18%,transparent)] px-3 py-1.5 font-paper-title text-[15px] leading-[1.3] font-semibold whitespace-nowrap">
              {countdown === 0 ? "D-DAY" : `D-${countdown}`}
            </span>
          )}
          {vote === "open" || (vote === "none" && isAdmin) ? (
            <Link
              to="/vote"
              className="grid min-h-[38px] place-items-center rounded-paper-pill border-2 border-(--on) px-4 py-1.5 font-paper-title text-[15px] leading-[1.3] font-semibold whitespace-nowrap text-(--on) no-underline"
            >
              {vote === "open" ? "투표하러 가기" : "투표 만들기"}
            </Link>
          ) : (
            vote === "none" && (
              <span className="text-sm leading-relaxed whitespace-nowrap opacity-85">
                아직 일정이 없어요
              </span>
            )
          )}
          <button
            type="button"
            onClick={onAddClick}
            className="min-h-[38px] rounded-paper-pill bg-(--on) px-4 py-2 font-paper-title text-[15px] leading-[1.3] font-semibold whitespace-nowrap text-(--mc)"
          >
            + 글 추가
          </button>
        </div>
      )}
      <div className="absolute right-[22px] -bottom-3.5 flex items-end">
        {articles.map((article) => {
          const selected = selectedId === article.id;
          const up = reading
            ? selected
            : allFacesUp || highlightedAuthor === article.member_id;
          return (
            <BannerFace
              key={article.id}
              article={article}
              href={recordPath(month, article.id)}
              up={up}
              selected={selected}
              dimmed={active && !up}
              onHighlight={onHighlight}
            />
          );
        })}
      </div>
    </header>
  );
}
