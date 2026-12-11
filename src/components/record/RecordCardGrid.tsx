import type { RecordMeeting } from "../../lib/record";
import { recordPath } from "../../lib/record-route";
import type { Retrospective, RetrospectiveEngagement } from "../../types";
import RecordCard from "./RecordCard";

interface RecordCardGridProps {
  articles: Retrospective[];
  engagement: Record<string, RetrospectiveEngagement>;
  meeting: RecordMeeting;
  highlightedAuthor: string | null;
  onHighlight: (author: string | null) => void;
  onPrefetch?: (id: string) => Promise<void>;
  // 글을 올릴 수 있는 달이면 끝에 초대 카드를 붙인다
  canAdd: boolean;
  onAddClick: () => void;
}

export default function RecordCardGrid({
  articles,
  engagement,
  meeting,
  highlightedAuthor,
  onHighlight,
  onPrefetch,
  canAdd,
  onAddClick,
}: RecordCardGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {articles.map((article) => (
        <RecordCard
          key={article.id}
          article={article}
          href={recordPath(meeting.month, article.id)}
          engagement={engagement[article.id]}
          highlighted={highlightedAuthor === article.member_id}
          onHighlight={onHighlight}
          onPrefetch={onPrefetch}
        />
      ))}
      {canAdd && (
        <button
          type="button"
          onClick={onAddClick}
          className="min-h-[120px] rounded-paper-card border-2 border-dashed border-[color-mix(in_srgb,var(--mc)_45%,transparent)] px-[18px] py-4 text-left text-[14.5px] text-paper-soft hover:bg-paper-ink/[0.03]"
        >
          <b className="mb-1 block font-paper-title text-[19px] font-semibold text-(--mc)">
            + 내 회고 올리기
          </b>
          모임 전에 올려 주세요. 지금 {articles.length}편이 올라왔어요.
        </button>
      )}
    </div>
  );
}
