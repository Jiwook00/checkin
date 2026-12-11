import { Link } from "react-router-dom";
import type { CssVars } from "./cssVars";
import EmotionBlob from "../EmotionBlob";
import { getArticleAvatar } from "../../lib/avatar";
import { cutRecordPreview } from "../../lib/record";
import type { Retrospective, RetrospectiveEngagement } from "../../types";

interface RecordCardProps {
  article: Retrospective;
  href: string;
  engagement: RetrospectiveEngagement | undefined;
  highlighted: boolean;
  onHighlight: (author: string | null) => void;
  onPrefetch?: (id: string) => Promise<void>;
}

const SOURCE_BADGES = {
  notion: { letter: "N", name: "Notion" },
  tistory: { letter: "T", name: "티스토리" },
} as const;

function getSourceChip(article: Retrospective): {
  letter: string;
  name: string;
} | null {
  if (!article.source_url) return null;
  if (article.source_type !== "other")
    return SOURCE_BADGES[article.source_type];
  try {
    return {
      letter: "↗",
      name: new URL(article.source_url).hostname.replace(/^www\./, ""),
    };
  } catch {
    return { letter: "↗", name: "원문" };
  }
}

export default function RecordCard({
  article,
  href,
  engagement,
  highlighted,
  onHighlight,
  onPrefetch,
}: RecordCardProps) {
  const nickname = article.checkin_members?.nickname ?? "알 수 없음";
  const avatar = getArticleAvatar(article.avatar);
  const chip = getSourceChip(article);
  const preview =
    article.parse_status === "failed" ? "" : cutRecordPreview(article.preview);

  return (
    <article
      data-testid="record-card"
      data-highlighted={highlighted}
      style={{ "--fc": `var(--color-emo-${avatar.color})` } as CssVars}
      onMouseEnter={() => {
        onHighlight(article.member_id);
        void onPrefetch?.(article.id);
      }}
      onTouchStart={() => void onPrefetch?.(article.id)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(article.member_id)}
      onBlur={() => onHighlight(null)}
      className={`relative flex min-w-0 flex-col gap-[5px] rounded-paper-card bg-[color-mix(in_srgb,var(--fc)_15%,var(--color-paper-card))] px-4 pt-3.5 pb-3 transition-colors hover:bg-[color-mix(in_srgb,var(--fc)_24%,var(--color-paper-card))] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-paper-ink motion-reduce:transition-none ${
        highlighted ? "shadow-[0_0_0_2.5px_var(--color-paper-ink)]" : ""
      }`}
    >
      <div className="flex items-center gap-2 text-[13px] text-paper-soft">
        <EmotionBlob avatar={avatar} size={30} className="flex-none" />
        <b className="font-paper-title text-[15px] leading-[1.3] font-semibold text-paper-ink">
          {nickname}
        </b>
        {chip && (
          <a
            href={article.source_url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${chip.name} 원문 새 탭에서 열기`}
            className="relative z-10 ml-auto inline-flex min-h-[22px] min-w-0 items-center gap-1 rounded-paper-pill bg-paper-white/60 py-px pr-2 pl-[3px] font-paper-title text-xs leading-[1.3] font-medium whitespace-nowrap text-paper-ink no-underline hover:bg-paper-white"
          >
            <span className="grid size-4 shrink-0 place-items-center rounded-full bg-paper-ink text-[9px] leading-none text-paper-white">
              {chip.letter}
            </span>
            <span className="truncate">{chip.name} ↗</span>
          </a>
        )}
      </div>
      <h2 className="mt-0.5 font-paper-title text-[19px] leading-[1.3] font-semibold tracking-[-0.01em]">
        <Link to={href} className="wrap-anywhere after:absolute after:inset-0">
          {article.title}
        </Link>
      </h2>
      {preview ? (
        <p className="line-clamp-2 text-[14.5px] leading-[1.6] text-paper-soft">
          {preview}
        </p>
      ) : (
        <p className="text-sm text-paper-soft">
          {article.source_url
            ? "미리보기가 없는 글이에요. 원문에서 읽어요."
            : "아직 내용이 없는 글이에요."}
        </p>
      )}
      <p className="mt-auto flex min-h-8 items-center gap-2 pt-1 text-[13px] font-medium text-paper-soft tabular-nums">
        ♡ {engagement?.reaction_count ?? 0} · 댓글{" "}
        {engagement?.comment_count ?? 0}
      </p>
    </article>
  );
}
