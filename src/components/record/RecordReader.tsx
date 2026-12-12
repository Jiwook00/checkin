import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useDemoGuard } from "../../hooks/useDemoGuard";
import type { ArticleRefreshStatus } from "../../lib/article-refresh";
import { getArticleAvatar } from "../../lib/avatar";
import { getRecordNeighbors, type RecordMeeting } from "../../lib/record";
import { recordPath } from "../../lib/record-route";
import type { Retrospective, RetrospectiveBody } from "../../types";
import { paperReadingClass } from "../paper/reading";
import CommentSection from "../CommentSection";
import EmptyState from "../paper/EmptyState";
import EmotionBlob from "../EmotionBlob";
import type { CssVars } from "./cssVars";

interface RecordReaderProps {
  article: Retrospective;
  // 글을 열 때 따로 받는 본문 (#278). undefined는 받는 중
  body: RetrospectiveBody | "error" | undefined;
  onRetryBody: () => void;
  articles: Retrospective[];
  meeting: RecordMeeting;
  memberId: string;
  keyboardEnabled: boolean;
  onEdit: (article: Retrospective) => void;
  onDelete: (id: string) => Promise<void>;
  refreshStatus: ArticleRefreshStatus | undefined;
  onRefresh: (id: string) => Promise<void>;
}

const readerButton =
  "inline-flex min-h-9 items-center rounded-paper-pill border border-paper-line bg-paper-white px-3 font-paper-title text-sm leading-[1.3] font-semibold whitespace-nowrap hover:border-paper-soft disabled:opacity-40";

function getNickname(article: Retrospective) {
  return article.checkin_members?.nickname ?? "알 수 없음";
}

function emotionColor(article: Retrospective): CssVars {
  return {
    "--fc": `var(--color-emo-${getArticleAvatar(article.avatar).color})`,
  };
}

function OriginalLink({
  url,
  prominent = false,
  variant = "button",
}: {
  url: string;
  prominent?: boolean;
  variant?: "button" | "text";
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={
        prominent
          ? "inline-flex min-h-9 shrink-0 items-center rounded-paper-pill bg-paper-ink px-3 font-paper-title text-sm font-semibold text-paper-white"
          : variant === "text"
            ? "inline-flex min-h-9 items-center text-[14.5px] font-semibold text-paper-soft underline decoration-paper-faint underline-offset-[3px] hover:text-paper-ink"
            : readerButton
      }
    >
      원문 열기 ↗
    </a>
  );
}

function ReaderContent({
  article,
  body,
  onRetryBody,
}: Pick<RecordReaderProps, "article" | "body" | "onRetryBody">) {
  const url = article.source_url;
  if (article.parse_status === "failed") {
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-paper-card border border-paper-line bg-paper-white p-4">
        <div>
          <p className="font-paper-title text-lg font-semibold">
            본문을 가져오지 못했어요.
          </p>
          <p className="text-sm text-paper-soft">
            반응과 댓글은 여기 남길 수 있어요.
          </p>
        </div>
        {url && <OriginalLink url={url} prominent />}
      </div>
    );
  }

  if (body === "error") {
    return (
      <EmptyState
        kind="error"
        title="본문을 불러오지 못했어요."
        action={
          <button type="button" className={readerButton} onClick={onRetryBody}>
            다시 시도
          </button>
        }
      />
    );
  }
  if (body?.id !== article.id) {
    return <EmptyState kind="loading" title="본문을 불러오는 중이에요" />;
  }

  return (
    <>
      {article.parse_status === "degraded" && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-paper-card border border-paper-line bg-paper-white px-3.5 py-2.5 text-sm text-paper-soft">
          <p>본문을 일부만 가져왔어요.</p>
          {url && <OriginalLink url={url} />}
        </div>
      )}
      <div className={paperReadingClass}>
        {article.content_type === "written" && body.content_html ? (
          <div dangerouslySetInnerHTML={{ __html: body.content_html }} />
        ) : body.content_markdown ? (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {body.content_markdown}
          </ReactMarkdown>
        ) : (
          <p>아직 내용이 없는 글이에요.</p>
        )}
      </div>
    </>
  );
}

export default function RecordReader({
  article,
  body,
  onRetryBody,
  articles,
  meeting,
  memberId,
  keyboardEnabled,
  onEdit,
  onDelete,
  refreshStatus,
  onRefresh,
}: RecordReaderProps) {
  const guard = useDemoGuard();
  const navigate = useNavigate();
  const panel = useRef<HTMLElement>(null);
  const monthPath = recordPath(meeting.month);
  const { previous, next } = getRecordNeighbors(articles, article.id);
  const previousPath = previous && recordPath(meeting.month, previous.id);
  const nextPath = next && recordPath(meeting.month, next.id);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const canRefresh = article.content_type === "url" && !!article.source_url;
  const actionsBusy = deleting || refreshStatus?.phase === "pending";

  const deleteArticle = async () => {
    if (guard()) return;
    if (!window.confirm("이 회고 글을 삭제할까요?")) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await onDelete(article.id);
    } catch {
      setDeleteError(true);
      setDeleting(false);
    }
  };

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);

  // 읽기 화면에 포커스를 옮기기 전에 키보드 이동을 받을 수 있게 한다.
  useLayoutEffect(() => {
    if (!keyboardEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      const editing =
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, [contenteditable=true]");
      const path =
        event.key === "Escape"
          ? monthPath
          : editing
            ? null
            : event.key === "ArrowLeft"
              ? previousPath
              : event.key === "ArrowRight"
                ? nextPath
                : null;
      if (!path) return;
      event.preventDefault();
      void navigate(path, { replace: true });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keyboardEnabled, monthPath, navigate, nextPath, previousPath]);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(150px,1fr)_minmax(0,3fr)]">
      <nav
        aria-label="이달의 글 목록"
        className="hidden min-w-0 gap-1.5 lg:grid"
      >
        {articles.map((item) => (
          <Link
            key={item.id}
            to={recordPath(meeting.month, item.id)}
            replace
            aria-current={item.id === article.id ? "page" : undefined}
            style={emotionColor(item)}
            className="flex min-w-0 items-center gap-2.5 rounded-paper-day px-2.5 py-2 hover:bg-paper-card aria-[current=page]:bg-[color-mix(in_srgb,var(--fc)_22%,var(--color-paper-card))] aria-[current=page]:ring-2 aria-[current=page]:ring-paper-ink aria-[current=page]:ring-inset"
          >
            <EmotionBlob
              avatar={getArticleAvatar(item.avatar)}
              size={30}
              className="shrink-0"
            />
            <span className="min-w-0">
              <span className="block font-paper-title text-[15px] leading-[1.3] font-semibold wrap-anywhere">
                {item.title}
              </span>
              <span className="block text-[13px] font-medium text-paper-soft">
                {getNickname(item)}
              </span>
            </span>
          </Link>
        ))}
      </nav>

      <article
        ref={panel}
        aria-label="회고 읽기"
        tabIndex={-1}
        className="min-h-app min-w-0 bg-paper-card outline-none md:min-h-0 md:rounded-paper-reader"
      >
        <div className="sticky top-app z-20 flex flex-wrap justify-between gap-2 border-b border-paper-line bg-paper-card px-4 py-3 md:static md:rounded-t-paper-reader md:border-0 md:px-6 md:pt-5">
          <Link
            to={monthPath}
            replace
            aria-label="닫기"
            className={readerButton}
          >
            ← 목록
          </Link>
          <div className="flex gap-1.5">
            <button
              type="button"
              className={readerButton}
              disabled={!previousPath}
              onClick={() =>
                previousPath && void navigate(previousPath, { replace: true })
              }
            >
              ← 이전 글
            </button>
            <button
              type="button"
              className={readerButton}
              disabled={!nextPath}
              onClick={() =>
                nextPath && void navigate(nextPath, { replace: true })
              }
            >
              다음 글 →
            </button>
          </div>
        </div>

        <div className="px-5 pt-4 pb-6 md:px-6">
          <h1 className="mb-0 font-paper-title text-[28px] leading-[1.3] font-bold tracking-[-0.02em] wrap-anywhere">
            {article.title}
          </h1>
          <p
            data-testid="reader-byline"
            className="mb-6 flex min-h-9 flex-wrap items-center"
          >
            <span className="font-paper-title text-base leading-[1.3] font-semibold wrap-anywhere text-paper-ink">
              {getNickname(article)}
            </span>
            {article.source_url &&
              article.parse_status !== "failed" &&
              article.parse_status !== "degraded" && (
                <>
                  <span aria-hidden="true" className="mx-2 text-paper-faint">
                    ·
                  </span>
                  <OriginalLink url={article.source_url} variant="text" />
                </>
              )}
          </p>
          {article.member_id === memberId && (
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={readerButton}
                disabled={actionsBusy}
                onClick={() => {
                  if (!guard()) onEdit(article);
                }}
              >
                글 수정
              </button>
              <button
                type="button"
                className={readerButton}
                disabled={actionsBusy}
                onClick={() => void deleteArticle()}
              >
                글 삭제
              </button>
              {canRefresh && (
                <>
                  <button
                    type="button"
                    className={`${readerButton} aria-disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink`}
                    aria-disabled={actionsBusy}
                    onClick={() => {
                      if (actionsBusy || guard()) return;
                      setDeleteError(false);
                      void onRefresh(article.id);
                    }}
                  >
                    원문 다시 가져오기
                  </button>
                  <p
                    role="status"
                    className="w-full text-sm break-keep text-paper-soft empty:sr-only"
                  >
                    {refreshStatus?.phase === "pending" &&
                      "원문을 다시 가져오는 중이에요."}
                    {refreshStatus?.phase === "success" &&
                      "원문을 다시 가져왔어요."}
                    {refreshStatus?.phase === "failure" &&
                      `${article.parse_status === "failed" ? "기존 글은 그대로예요." : "기존 본문을 그대로 보여드려요."} ${refreshStatus.message}`}
                  </p>
                </>
              )}
              {deleteError && (
                <p role="alert">글을 삭제하지 못했어요. 다시 시도해 주세요.</p>
              )}
            </div>
          )}
          <ReaderContent
            article={article}
            body={body}
            onRetryBody={onRetryBody}
          />
        </div>
        <CommentSection
          key={article.id}
          retrospectiveId={article.id}
          currentMemberId={memberId}
        />
      </article>
    </div>
  );
}
