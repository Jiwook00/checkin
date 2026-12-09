import { useState } from "react";
import type { AdminMember, ReviewInput } from "../../lib/reminder-drafts";
import { getArticleAvatar } from "../../lib/avatar";
import type { AvatarConfig, ReminderDraft } from "../../types";
import EmptyState from "../paper/EmptyState";
import PaperButton from "../paper/PaperButton";
import DraftCard from "./DraftCard";
import type { GenerateProgress } from "./GenerateStep";

const FILTERS = ["전체", "검토 전", "승인", "반려"] as const;
type Filter = (typeof FILTERS)[number];

function matches(filter: Filter, draft?: ReminderDraft): boolean {
  if (filter === "전체") return true;
  if (!draft) return false;
  if (filter === "검토 전") return draft.status === "draft";
  if (filter === "승인")
    return draft.status === "approved" || draft.status === "edited";
  return draft.status === "rejected";
}

interface ReviewStepProps {
  members: AdminMember[];
  writtenIds: Set<string>;
  draftByMember: Map<string, ReminderDraft>;
  progress: Record<string, GenerateProgress>;
  // 멤버별 가장 최근 글 얼굴. 글이 없는 멤버는 회색 얼굴이다
  faces: Map<string, AvatarConfig>;
  onGenerate: (memberIds: string[]) => void;
  onReview: (
    draft: ReminderDraft,
    review: ReviewInput,
  ) => Promise<string | null>;
  onSend: (draft: ReminderDraft, sent: boolean) => Promise<string | null>;
}

// ③ 검토: 멤버별 카드에서 메일 · 고른 재료 · 규칙 채점을 보고 승인 / 수정 / 반려 후 복사한다
export default function ReviewStep({
  members,
  writtenIds,
  draftByMember,
  progress,
  faces,
  onGenerate,
  onReview,
  onSend,
}: ReviewStepProps) {
  const [filter, setFilter] = useState<Filter>("전체");

  // 이미 쓴 멤버는 '전체'에서만 보인다 (검토할 초안이 없다)
  const shown = members.filter((m) =>
    filter === "전체"
      ? true
      : !writtenIds.has(m.id) && matches(filter, draftByMember.get(m.id)),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <PaperButton
            key={f}
            size="sm"
            variant={filter === f ? "ink" : "line"}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f}
          </PaperButton>
        ))}
      </div>
      {shown.length === 0 && (
        <EmptyState kind="empty" title="이 조건에 맞는 멤버가 없어요." />
      )}
      {shown.map((m) => (
        <DraftCard
          key={m.id}
          nickname={m.nickname}
          avatar={faces.get(m.id) ?? getArticleAvatar(null)}
          draft={draftByMember.get(m.id)}
          written={writtenIds.has(m.id)}
          generating={progress[m.id]?.state === "running"}
          onGenerate={() => onGenerate([m.id])}
          onReview={onReview}
          onSend={onSend}
        />
      ))}
    </div>
  );
}
