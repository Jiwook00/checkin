import { useState, type FormEvent } from "react";
import type { Announcement } from "../../types";
import AnnouncementCard from "../record/AnnouncementCard";
import EmptyState from "../paper/EmptyState";
import PageHeader from "../paper/PageHeader";
import PaperButton from "../paper/PaperButton";
import PaperField from "../paper/PaperField";

interface Props {
  announcement: Announcement | null | undefined | "error";
  /** 새 공지를 쓸 때 미리보기에 이름으로 보일 로그인한 관리자 닉네임 */
  authorName: string;
  onRetry: () => void;
  onSave: (content: string, id?: string) => Promise<void>;
  onDeactivate: (id: string) => Promise<void>;
}

export default function AdminAnnouncementsPage({
  announcement,
  authorName,
  onRetry,
  onSave,
  onDeactivate,
}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const active = typeof announcement === "object" ? announcement : null;
  const content = draft ?? active?.content ?? "";
  const unchanged = content.trim() === active?.content;

  async function submit(action: () => Promise<void>, message: string) {
    setSubmitting(true);
    setStatus("");
    setError("");
    try {
      await action();
      setDraft(null);
      setStatus(message);
    } catch {
      setError("공지를 변경하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !content.trim() || unchanged) return;
    void submit(
      () => onSave(content.trim(), active?.id),
      active ? "공지를 수정했어요." : "공지를 등록했어요.",
    );
  }

  return (
    <section>
      <PageHeader
        title="공지"
        description={
          active
            ? "기록의 맥락 칸에 게시 중이에요."
            : "기록에 보일 공지를 작성해 주세요."
        }
      />
      {announcement === undefined ? (
        <EmptyState kind="loading" title="공지를 불러오는 중이에요." />
      ) : announcement === "error" ? (
        <EmptyState
          kind="error"
          title="공지를 불러오지 못했어요."
          action={
            <PaperButton variant="line" onClick={onRetry}>
              다시 불러오기
            </PaperButton>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:items-start">
          <form
            onSubmit={save}
            className="rounded-paper-card bg-paper-card p-5 md:p-6"
          >
            <PaperField
              as="textarea"
              label="공지 내용"
              rows={6}
              value={content}
              onChange={(event) => setDraft(event.target.value)}
              disabled={submitting}
              className="resize-y"
            />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {active && (
                <PaperButton
                  type="button"
                  variant="line"
                  disabled={submitting}
                  onClick={() =>
                    void submit(
                      () => onDeactivate(active.id),
                      "공지를 내렸어요.",
                    )
                  }
                >
                  공지 내리기
                </PaperButton>
              )}
              <PaperButton
                type="submit"
                disabled={submitting || !content.trim() || unchanged}
              >
                {active ? "수정 저장" : "공지 등록"}
              </PaperButton>
            </div>
          </form>
          {/* 기록 맥락 칸과 같은 바탕 위에 같은 카드를 놓는다 */}
          <div
            role="group"
            aria-label="맥락 칸 미리보기"
            className="rounded-paper-card bg-paper-context p-3.5"
          >
            <p className="mb-2.5 font-paper-title text-[13px] font-semibold text-paper-soft">
              맥락 칸 미리보기
            </p>
            {content.trim() ? (
              <AnnouncementCard
                content={content.trim()}
                author={active?.checkin_members?.nickname ?? authorName}
              />
            ) : (
              <p className="py-6 text-center text-sm text-paper-soft">
                공지를 쓰면 여기에 보여요.
              </p>
            )}
          </div>
        </div>
      )}
      {status && (
        <p role="status" className="mt-4 text-sm text-paper-soft">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-error">
          {error}
        </p>
      )}
    </section>
  );
}
