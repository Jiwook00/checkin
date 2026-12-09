import { useEffect, useMemo, useState } from "react";
import type { Comment, Reaction, ReactionTargetType } from "../types";
import { addComment, deleteComment, fetchComments } from "../lib/comments";
import {
  fetchReactions,
  groupReactions,
  toggleReaction,
} from "../lib/reactions";
import { memberColorClass } from "../lib/vote";
import ReactionBar from "./ReactionBar";

interface CommentSectionProps {
  retrospectiveId: string;
  currentMemberId: string;
  onCommentCountChange?: (count: number) => void;
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const hour = 3_600_000;
  const day = 86_400_000;
  if (diff < hour) return "방금 전";
  if (diff < day) return `${Math.floor(diff / hour)}시간 전`;
  if (diff < day * 7) return `${Math.floor(diff / day)}일 전`;
  return new Date(iso).toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
  });
}

function Avatar({
  url,
  name,
  memberId,
}: {
  url: string | null;
  name: string;
  memberId: string;
}) {
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className="h-8 w-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white ${memberColorClass(
        memberId,
      )}`}
    >
      {name.slice(0, 1)}
    </span>
  );
}

export default function CommentSection({
  retrospectiveId,
  currentMemberId,
  onCommentCountChange,
}: CommentSectionProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [commentsError, setCommentsError] = useState(false);
  const [reactionsError, setReactionsError] = useState(false);
  const [changeError, setChangeError] = useState<{
    target: string;
    message: string;
  } | null>(null);

  const loadReactions = async (forComments: Comment[]) => {
    try {
      setReactions(
        await fetchReactions([
          retrospectiveId,
          ...forComments.map((c) => c.id),
        ]),
      );
      setReactionsError(false);
    } catch {
      setReactionsError(true);
    }
  };

  const load = async () => {
    let currentComments = comments;
    try {
      currentComments = await fetchComments(retrospectiveId);
      setComments(currentComments);
      setCommentsError(false);
      onCommentCountChange?.(currentComments.length);
    } catch {
      setCommentsError(true);
    }
    await loadReactions(currentComments);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retrospectiveId]);

  // 레터 등에서 특정 댓글로 딥링크(#comment-<id>)될 때: 스크롤 + 잠깐 강조
  useEffect(() => {
    if (comments.length === 0) return;
    const hash = window.location.hash;
    if (!hash.startsWith("#comment-")) return;
    const el = document.getElementById(hash.slice(1));
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.style.transition = "background-color 0.6s ease";
      el.style.backgroundColor = "rgba(217, 106, 80, 0.12)";
      window.setTimeout(() => {
        el.style.backgroundColor = "";
      }, 1800);
    });
  }, [comments]);

  const handleToggle = async (
    targetType: ReactionTargetType,
    targetId: string,
    emoji: string,
  ) => {
    const mine = reactions.some(
      (r) =>
        r.target_type === targetType &&
        r.target_id === targetId &&
        r.emoji === emoji &&
        r.member_id === currentMemberId,
    );
    setChangeError(null);
    try {
      await toggleReaction(targetType, targetId, emoji, currentMemberId, mine);
      await loadReactions(comments);
    } catch {
      setChangeError({
        target: targetId,
        message: "반응을 변경하지 못했어요. 다시 시도해 주세요.",
      });
    }
  };

  const handleSubmit = async () => {
    const body = draft.trim();
    if (!body || submitting) return;
    setSubmitting(true);
    setChangeError(null);
    try {
      await addComment(retrospectiveId, currentMemberId, body);
      setDraft("");
      await load();
    } catch {
      setChangeError({
        target: "form",
        message: "댓글을 남기지 못했어요. 다시 시도해 주세요.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setChangeError(null);
    try {
      await deleteComment(id);
      await load();
    } catch {
      setChangeError({
        target: id,
        message: "댓글을 삭제하지 못했어요. 다시 시도해 주세요.",
      });
    }
  };

  const postGroups = useMemo(
    () =>
      groupReactions(
        reactions,
        "retrospective",
        retrospectiveId,
        currentMemberId,
      ),
    [reactions, retrospectiveId, currentMemberId],
  );

  const renderChangeError = (target: string) =>
    changeError?.target === target && (
      <p role="alert" className="mt-2 text-sm text-error">
        {changeError.message}
      </p>
    );

  return (
    <section id="comments" className="mx-auto max-w-3xl px-6 pb-20">
      {/* 글 반응 */}
      <div className="border-t border-hairline pt-6">
        {reactionsError ? (
          <p role="alert" className="text-sm text-error">
            반응을 불러오지 못했어요.
          </p>
        ) : (
          <ReactionBar
            groups={postGroups}
            onToggle={(e) =>
              void handleToggle("retrospective", retrospectiveId, e)
            }
          />
        )}
        {renderChangeError(retrospectiveId)}
      </div>

      {/* 댓글 */}
      <div className="mt-10">
        <h2 className="mb-5 text-sm font-bold text-ink">
          댓글{" "}
          {!commentsError && (
            <span className="font-medium text-muted">{comments.length}</span>
          )}
        </h2>

        {commentsError && (
          <p role="alert" className="mb-2 text-sm text-error">
            댓글을 불러오지 못했어요.
          </p>
        )}
        {comments.length === 0 ? (
          !commentsError && (
            <p className="mb-2 text-sm text-muted-soft">
              첫 댓글을 남겨보세요.
            </p>
          )
        ) : (
          <ul className="space-y-6">
            {comments.map((c) => {
              const name = c.checkin_members?.nickname ?? "알 수 없음";
              const groups = groupReactions(
                reactions,
                "comment",
                c.id,
                currentMemberId,
              );
              return (
                <li
                  key={c.id}
                  id={`comment-${c.id}`}
                  className="group flex scroll-mt-24 gap-3 rounded-lg"
                >
                  <Avatar
                    url={c.checkin_members?.avatar_url ?? null}
                    name={name}
                    memberId={c.member_id}
                  />
                  <div className="flex-1">
                    <div className="mb-0.5 flex items-baseline gap-2">
                      <span className="text-[13.5px] font-bold text-ink">
                        {name}
                      </span>
                      <span className="text-xs text-muted-soft">
                        {formatRelative(c.created_at)}
                      </span>
                      {c.member_id === currentMemberId && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(c.id)}
                          className="ml-auto text-xs text-muted-soft opacity-0 transition hover:text-error group-hover:opacity-100"
                        >
                          삭제
                        </button>
                      )}
                    </div>
                    <p className="mb-2 whitespace-pre-wrap text-sm text-body">
                      {c.body}
                    </p>
                    {!reactionsError && (
                      <ReactionBar
                        size="sm"
                        groups={groups}
                        onToggle={(e) => void handleToggle("comment", c.id, e)}
                      />
                    )}
                    {renderChangeError(c.id)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* 작성창 */}
        <div className="mt-6 rounded-[8px] border border-hairline bg-canvas p-3 transition-colors focus-within:border-ink">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="한마디 남기…"
            rows={2}
            className="w-full resize-none text-sm text-ink outline-none placeholder:text-muted-soft"
          />
          {renderChangeError("form")}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={!draft.trim() || submitting}
              className="h-8 rounded-[8px] bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-active disabled:bg-primary-disabled disabled:text-muted"
            >
              남기기
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
