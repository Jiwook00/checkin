import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getArticleAvatar } from "../../lib/avatar";
import {
  formatRecordArticleDate,
  getRecordNeighbors,
  type RecordMeeting,
} from "../../lib/record";
import { recordPath } from "../../lib/record-route";
import type { Retrospective } from "../../types";
import CommentSection from "../CommentSection";
import EmotionBlob from "../EmotionBlob";
import type { CssVars } from "./cssVars";

interface RecordReaderProps {
  article: Retrospective;
  articles: Retrospective[];
  meeting: RecordMeeting;
  memberId: string;
  keyboardEnabled: boolean;
  onEdit: (article: Retrospective) => void;
  onDelete: (id: string) => Promise<void>;
}

const readerButton =
  "inline-flex min-h-9 items-center rounded-paper-pill border border-paper-line bg-paper-white px-3 text-sm whitespace-nowrap hover:border-paper-soft disabled:opacity-40";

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
}: {
  url: string;
  prominent?: boolean;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={
        prominent
          ? "inline-flex min-h-9 shrink-0 items-center rounded-paper-pill bg-paper-ink px-3 font-paper-title text-sm text-paper-white"
          : readerButton
      }
    >
      원문 열기 ↗
    </a>
  );
}

function ReaderContent({ article }: { article: Retrospective }) {
  const url = article.source_url;
  if (article.parse_status === "failed") {
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-paper-card border border-paper-line bg-paper-white p-4">
        <div>
          <p className="font-paper-title text-lg">본문을 가져오지 못했어요.</p>
          <p className="text-sm text-paper-soft">
            반응과 댓글은 여기 남길 수 있어요.
          </p>
        </div>
        {url && <OriginalLink url={url} prominent />}
      </div>
    );
  }

  return (
    <>
      {article.parse_status === "degraded" && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-paper-card border border-paper-line bg-paper-white px-3.5 py-2.5 text-sm text-paper-soft">
          <p>본문을 일부만 가져왔어요.</p>
          {url && <OriginalLink url={url} />}
        </div>
      )}
      <div className="prose max-w-none font-paper-reading text-[17px] leading-[1.95] wrap-anywhere text-paper-ink prose-headings:text-paper-ink prose-a:text-paper-ink prose-pre:whitespace-pre-wrap prose-table:break-all prose-img:rounded-lg">
        {article.content_type === "written" && article.content_html ? (
          <div dangerouslySetInnerHTML={{ __html: article.content_html }} />
        ) : article.content_markdown ? (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {article.content_markdown}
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
  articles,
  meeting,
  memberId,
  keyboardEnabled,
  onEdit,
  onDelete,
}: RecordReaderProps) {
  const navigate = useNavigate();
  const panel = useRef<HTMLElement>(null);
  const monthPath = recordPath(meeting.month);
  const { previous, next } = getRecordNeighbors(articles, article.id);
  const previousPath = previous && recordPath(meeting.month, previous.id);
  const nextPath = next && recordPath(meeting.month, next.id);
  const dateLabel = formatRecordArticleDate(article, meeting);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const deleteArticle = async () => {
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

  useEffect(() => {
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
              <span className="block font-paper-title text-[15px] leading-snug wrap-anywhere">
                {item.title}
              </span>
              <span className="block text-[13px] text-paper-soft">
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
        className="min-h-dvh min-w-0 bg-paper-card outline-none md:min-h-0 md:rounded-paper-reader"
      >
        <div className="sticky top-0 z-20 flex flex-wrap justify-between gap-2 border-b border-paper-line bg-paper-card px-4 py-3 md:static md:rounded-t-paper-reader md:border-0 md:px-6 md:pt-5">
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
          <div
            style={emotionColor(article)}
            className="mb-4 flex items-center gap-3.5 rounded-paper-card bg-[color-mix(in_srgb,var(--fc)_20%,var(--color-paper-card))] px-3.5 py-3"
          >
            <EmotionBlob
              avatar={getArticleAvatar(article.avatar)}
              size={46}
              className="shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="font-paper-title text-[17px] wrap-anywhere">
                {getNickname(article)}
              </p>
              <p className="text-[13px] text-paper-soft">
                {Number(article.session.slice(5))}월 회고
                {dateLabel && ` · ${dateLabel}`}
              </p>
            </div>
            {article.source_url &&
              article.parse_status !== "failed" &&
              article.parse_status !== "degraded" && (
                <OriginalLink url={article.source_url} />
              )}
          </div>
          <h1 className="mb-4 font-paper-title text-[28px] leading-snug wrap-anywhere">
            {article.title}
          </h1>
          {article.member_id === memberId && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={readerButton}
                disabled={deleting}
                onClick={() => onEdit(article)}
              >
                글 수정
              </button>
              <button
                type="button"
                className={readerButton}
                disabled={deleting}
                onClick={() => void deleteArticle()}
              >
                글 삭제
              </button>
              {deleteError && (
                <p role="alert">글을 삭제하지 못했어요. 다시 시도해 주세요.</p>
              )}
            </div>
          )}
          <ReaderContent article={article} />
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
