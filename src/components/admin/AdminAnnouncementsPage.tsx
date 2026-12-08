import { useState, type FormEvent } from "react";
import type { Announcement } from "../../types";

interface Props {
  announcement: Announcement | null | undefined | "error";
  onRetry: () => void;
  onSave: (content: string, id?: string) => Promise<void>;
  onDeactivate: (id: string) => Promise<void>;
}

export default function AdminAnnouncementsPage({
  announcement,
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
    if (submitting || !content.trim() || content.trim() === active?.content)
      return;
    void submit(
      () => onSave(content.trim(), active?.id),
      active ? "공지를 수정했어요." : "공지를 등록했어요.",
    );
  }

  return (
    <section className="max-w-xl">
      <h1 className="mb-5 text-xl font-semibold text-ink">공지</h1>
      {announcement === undefined ? (
        <p role="status" className="text-sm text-muted">
          공지를 불러오는 중이에요.
        </p>
      ) : announcement === "error" ? (
        <div className="space-y-3 text-sm">
          <p role="alert" className="text-muted">
            공지를 불러오지 못했어요.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md border border-hairline px-3 py-2 font-semibold text-ink"
          >
            다시 불러오기
          </button>
        </div>
      ) : (
        <form
          onSubmit={save}
          className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5"
        >
          <p className="mb-4 text-sm text-muted">
            {active
              ? "기록의 맥락 칸에 게시 중이에요."
              : "기록에 보일 공지를 작성해 주세요."}
          </p>
          <label
            htmlFor="announcement-content"
            className="mb-2 block text-sm font-semibold text-ink"
          >
            공지 내용
          </label>
          <textarea
            id="announcement-content"
            rows={5}
            value={content}
            onChange={(event) => setDraft(event.target.value)}
            disabled={submitting}
            className="block w-full resize-y rounded-lg border border-hairline bg-surface-card px-3 py-2.5 text-[15px] leading-relaxed text-ink focus-visible:outline-primary"
          />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {active && (
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  void submit(() => onDeactivate(active.id), "공지를 내렸어요.")
                }
                className="min-h-10 rounded-lg border border-hairline px-3 text-sm font-semibold text-ink hover:bg-surface-card disabled:opacity-50"
              >
                공지 내리기
              </button>
            )}
            <button
              type="submit"
              disabled={
                submitting ||
                !content.trim() ||
                content.trim() === active?.content
              }
              className="min-h-10 rounded-lg bg-primary px-3 text-sm font-semibold text-on-primary disabled:opacity-50"
            >
              {active ? "수정 저장" : "공지 등록"}
            </button>
          </div>
        </form>
      )}
      {status && (
        <p role="status" className="mt-3 text-sm text-muted">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink">
          {error}
        </p>
      )}
    </section>
  );
}
