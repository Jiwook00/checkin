import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import type { Member } from "../hooks/useAuth";
import { useDemoGuard } from "../hooks/useDemoGuard";
import { IS_DEMO } from "../lib/demo/mode";
import { assertCanWrite } from "../lib/demo/write-guard";
import { paperButtonClass } from "./paper/paper-button";
import { getArticleAvatar } from "../lib/avatar";
import { appNow } from "../lib/clock";
import {
  getProfileFirstMonth,
  getProfileMoodRows,
  getProfileStreak,
  getProfileTotals,
} from "../lib/profile";
import { getMeetingMonth } from "../lib/record";
import {
  commentPreview,
  fetchReceivedComments,
  receivedCommentPath,
} from "../lib/received-comments";
import { recordPath } from "../lib/record-route";
import { supabase } from "../lib/supabase";
import { getConfirmedPolls, type ConfirmedPoll } from "../lib/vote";
import type {
  ReceivedComment,
  Retrospective,
  RetrospectiveEngagement,
} from "../types";
import AvatarCropModal from "./AvatarCropModal";
import EmotionBlob from "./EmotionBlob";
import MemberAvatar from "./MemberAvatar";
import EmptyState from "./paper/EmptyState";
import PaperButton from "./paper/PaperButton";
import PaperDialog from "./paper/PaperDialog";
import PaperSwitch from "./paper/PaperSwitch";
import type { CssVars } from "./record/cssVars";

const commentDmPreferences = [
  { key: "notify_comment_dm", label: "내 회고의 댓글" },
  {
    key: "notify_comment_participant_dm",
    label: "내가 댓글 단 다른 회고의 새 댓글",
  },
] as const;

type CommentDmPreference = (typeof commentDmPreferences)[number]["key"];

const RECENT_COUNT = 3;

interface ProfilePageProps {
  member: Member;
  articles: Retrospective[];
  engagement: Record<string, RetrospectiveEngagement>;
  engagementError: boolean;
  loading: boolean;
  articlesError: boolean;
  onAvatarUpdate: (url: string) => void;
  onNotifyCommentDmChange: (
    preference: CommentDmPreference,
    value: boolean,
  ) => void;
  onLogout: () => void;
}

function Card({
  title,
  hint,
  children,
  className = "",
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`min-w-0 rounded-paper-card bg-paper-card p-4 ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
        <h2
          id={titleId}
          className="font-paper-title text-[17px] font-bold text-paper-ink"
        >
          {title}
        </h2>
        {hint && <p className="text-[13px] text-paper-soft">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export default function ProfilePage({
  member,
  articles,
  engagement,
  engagementError,
  loading,
  articlesError,
  onAvatarUpdate,
  onNotifyCommentDmChange,
  onLogout,
}: ProfilePageProps) {
  const guard = useDemoGuard();
  const [polls, setPolls] = useState<ConfirmedPoll[] | "error" | null>(null);
  const [received, setReceived] = useState<ReceivedComment[] | "error" | null>(
    null,
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(false);
  const [savingNotify, setSavingNotify] = useState(false);
  const [notifyError, setNotifyError] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [now] = useState(appNow);

  // 연속 참여만 확정된 모임 날짜가 필요하다. 이 화면에서만 쓰는 값이라 여기서 가져온다
  useEffect(() => {
    let current = true;
    getConfirmedPolls().then(
      (confirmed) => current && setPolls(confirmed),
      () => current && setPolls("error"),
    );
    return () => {
      current = false;
    };
  }, []);

  // 받은 댓글도 이 화면에서만 쓰는 값이다. 최근 3개를 한 번에 가져온다
  useEffect(() => {
    let current = true;
    fetchReceivedComments(member.id).then(
      (comments) => current && setReceived(comments),
      () => current && setReceived("error"),
    );
    return () => {
      current = false;
    };
  }, [member.id]);

  const totals = useMemo(
    () => getProfileTotals(member.id, articles, engagement),
    [member.id, articles, engagement],
  );
  const firstMonth = useMemo(
    () => getProfileFirstMonth(member.id, articles),
    [member.id, articles],
  );
  const moodRows = useMemo(
    () => getProfileMoodRows(member.id, articles, now),
    [member.id, articles, now],
  );
  const streak = useMemo(
    () =>
      Array.isArray(polls)
        ? getProfileStreak(member.id, articles, polls, now)
        : null,
    [member.id, articles, polls, now],
  );
  const recent = useMemo(
    () =>
      articles
        .filter((article) => article.member_id === member.id)
        .slice(0, RECENT_COUNT),
    [member.id, articles],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (IS_DEMO) return;
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string" && ev.target.result) {
        setCropSrc(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleNotifyToggle = async (
    preference: CommentDmPreference,
    next: boolean,
  ) => {
    assertCanWrite();
    setSavingNotify(true);
    setNotifyError(false);
    const { error } = await supabase
      .from("checkin_members")
      .update({ [preference]: next })
      .eq("id", member.id);
    setSavingNotify(false);
    if (error) {
      setNotifyError(true);
      return;
    }
    onNotifyCommentDmChange(preference, next);
  };

  const handleCropConfirm = async (blob: Blob) => {
    assertCanWrite();
    setCropSrc(null);
    setUploading(true);
    setUploadError(false);
    try {
      const path = `avatars/${member.id}/avatar`;
      const { error: uploadError } = await supabase.storage
        .from("checkin-images")
        .upload(path, blob, { upsert: true, contentType: "image/jpeg" });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("checkin-images")
        .getPublicUrl(path);

      const url = `${data.publicUrl}?t=${appNow().getTime()}`;

      const { error: updateError } = await supabase
        .from("checkin_members")
        .update({ avatar_url: url })
        .eq("id", member.id);

      if (updateError) throw updateError;

      onAvatarUpdate(url);
    } catch {
      setUploadError(true);
    } finally {
      setUploading(false);
    }
  };

  if (articlesError) {
    return <EmptyState kind="error" title="글 목록을 불러오지 못했어요." />;
  }
  if (loading) {
    return <EmptyState kind="loading" title="불러오는 중이에요" />;
  }

  const stats = [
    { label: "쓴 회고", value: `${totals.articles}` },
    {
      label: "연속 참여",
      value: streak === null ? "…" : `${streak}달`,
    },
    {
      label: "받은 반응·댓글",
      value: engagementError ? "–" : `${totals.reactions + totals.comments}`,
      detail: engagementError
        ? undefined
        : `반응 ${totals.reactions} · 댓글 ${totals.comments}`,
    },
  ];

  return (
    <div className="grid gap-y-4 md:grid-cols-[minmax(0,1fr)_300px] md:items-start md:gap-x-6">
      <header className="flex items-center gap-4 md:col-span-2">
        <MemberAvatar
          memberId={member.id}
          name={member.nickname}
          avatarUrl={member.avatar_url}
          size={72}
        />
        <div className="min-w-0">
          <h1 className="font-paper-title text-[22px] leading-tight font-bold tracking-[-0.02em] text-paper-ink md:text-[26px]">
            {member.nickname}
          </h1>
          <p className="mt-0.5 text-sm text-paper-soft">
            {firstMonth
              ? `${firstMonth.slice(0, 4)}년 ${Number(firstMonth.slice(5))}월 모임부터 함께했어요`
              : "첫 회고를 기다리고 있어요"}
          </p>
        </div>
      </header>

      <div className="grid min-w-0 gap-4">
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {stats.map(({ label, value, detail }) => (
            <div
              key={label}
              data-testid="profile-stat"
              className="min-w-0 rounded-paper-card bg-paper-card px-3 py-3 md:px-4"
            >
              <b className="block font-paper-title text-[24px] leading-tight font-extrabold tracking-[-0.02em] text-paper-ink tabular-nums md:text-[26px]">
                {value}
              </b>
              <span className="text-[13px] text-paper-soft">{label}</span>
              {detail && (
                <span className="mt-0.5 block text-xs text-paper-faint max-md:hidden">
                  {detail}
                </span>
              )}
            </div>
          ))}
        </div>

        <Card
          title="감정 줄"
          hint="그달 글에 고른 감정 얼굴이에요 · 누르면 그 글로 가요"
        >
          {moodRows.length === 0 ? (
            <p className="text-sm text-paper-soft">
              첫 회고를 쓰면 이곳에 그달의 감정 얼굴이 보여요.
            </p>
          ) : (
            <div className="grid gap-1.5">
              <div
                aria-hidden
                className="grid grid-cols-[2rem_repeat(12,minmax(0,1fr))] gap-[3px] text-center text-[10px] text-paper-faint md:grid-cols-[2.5rem_repeat(12,minmax(0,1fr))] md:gap-1.5"
              >
                <span />
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i}>{i + 1}</span>
                ))}
              </div>
              {moodRows.map(({ year, cells }) => (
                <div
                  key={year}
                  className="grid grid-cols-[2rem_repeat(12,minmax(0,1fr))] items-center gap-[3px] md:grid-cols-[2.5rem_repeat(12,minmax(0,1fr))] md:gap-1.5"
                >
                  <span className="text-[13px] font-semibold text-paper-soft">
                    {year}
                  </span>
                  {cells.map((cell, index) => {
                    const month = `${String(year).padStart(4, "0")}-${String(index + 1).padStart(2, "0")}`;
                    if (!cell) {
                      return (
                        <span
                          key={month}
                          data-testid="mood-cell"
                          className="aspect-square rounded-full border border-paper-line"
                        />
                      );
                    }
                    return (
                      <Link
                        key={month}
                        data-testid="mood-cell"
                        to={recordPath(month, cell.articleId)}
                        aria-label={`${year}년 ${index + 1}월 회고 열기`}
                        aria-describedby={`mood-title-${month}`}
                        className="group/mood relative aspect-square rounded-full transition-shadow hover:ring-2 hover:ring-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink motion-reduce:transition-none"
                      >
                        <EmotionBlob
                          avatar={getArticleAvatar(cell.avatar)}
                          className="block size-full"
                        />
                        <span
                          id={`mood-title-${month}`}
                          role="tooltip"
                          style={
                            {
                              // 양 끝 칸에서는 말풍선이 줄 안쪽으로 더 넓게 펼쳐진다.
                              "--mood-anchor": `${10 + (index * 80) / 11}%`,
                            } as CssVars
                          }
                          className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-20 hidden w-max max-w-48 translate-x-[calc(-1*var(--mood-anchor))] rounded-paper-menu bg-paper-white px-2.5 py-1.5 text-center font-paper-title text-xs leading-tight font-semibold wrap-anywhere text-paper-ink shadow-[0_10px_28px_-12px_var(--color-paper-soft),0_0_0_1px_var(--color-paper-line)] group-hover/mood:block group-focus-visible/mood:block motion-safe:animate-[record-bubble-in_160ms_ease-out] after:absolute after:-bottom-1.5 after:left-(--mood-anchor) after:-translate-x-1/2 after:border-x-[6px] after:border-t-[6px] after:border-x-transparent after:border-t-paper-white"
                        >
                          {cell.title}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </Card>

        {recent.length > 0 && (
          <Card title="최근 글">
            <ul className="grid gap-1.5">
              {recent.map((article) => {
                const month = getMeetingMonth(article.session);
                const avatar = getArticleAvatar(article.avatar);
                return (
                  <li key={article.id}>
                    <Link
                      to={month ? recordPath(month, article.id) : "/"}
                      style={
                        {
                          "--fc": `var(--color-emo-${avatar.color})`,
                        } as CssVars
                      }
                      className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl bg-[color-mix(in_srgb,var(--fc)_15%,var(--color-paper-card))] px-2.5 py-2 text-paper-ink no-underline transition-colors hover:bg-[color-mix(in_srgb,var(--fc)_26%,var(--color-paper-card))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink motion-reduce:transition-none"
                    >
                      <EmotionBlob avatar={avatar} size={30} />
                      <span className="truncate font-paper-title text-[15px] font-semibold">
                        {article.title}
                      </span>
                      {month && (
                        <small className="text-xs text-paper-soft">
                          {Number(month.slice(5))}월 모임
                        </small>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      <div className="mt-1 grid min-w-0 gap-4 md:mt-0">
        <Card title="받은 댓글" hint="내 글에 다른 사람이 남긴 최근 댓글이에요">
          {received === null ? (
            <p role="status" className="text-sm text-paper-soft">
              불러오는 중이에요
            </p>
          ) : received === "error" ? (
            <p role="alert" className="text-sm text-error">
              받은 댓글을 불러오지 못했어요.
            </p>
          ) : received.length === 0 ? (
            <p className="text-sm text-paper-soft">
              아직 받은 댓글이 없어요. 글에 댓글이 달리면 이곳에 보여요.
            </p>
          ) : (
            <ul className="grid gap-1.5">
              {received.map((comment) => {
                const name = comment.checkin_members?.nickname ?? "멤버";
                const month = getMeetingMonth(
                  comment.checkin_retrospectives.session,
                );
                return (
                  <li key={comment.id}>
                    <Link
                      to={receivedCommentPath(
                        comment.checkin_retrospectives.session,
                        comment.retrospective_id,
                        comment.id,
                      )}
                      className="grid grid-cols-[30px_minmax(0,1fr)] items-start gap-2.5 rounded-xl bg-paper-bg px-2.5 py-2 text-paper-ink no-underline transition-colors hover:bg-paper-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink motion-reduce:transition-none"
                    >
                      <MemberAvatar
                        memberId={comment.member_id}
                        name={name}
                        avatarUrl={comment.checkin_members?.avatar_url}
                        size={30}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] text-paper-soft">
                          <b className="font-semibold text-paper-ink">{name}</b>
                          {" · "}
                          {month ? `${Number(month.slice(5))}월 모임 · ` : ""}
                          {comment.checkin_retrospectives.title}
                        </span>
                        <span className="block truncate text-sm">
                          {commentPreview(comment.body)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="설정">
          <div className="divide-y divide-paper-line text-sm text-paper-ink">
            <div className="flex items-center justify-between gap-3 pb-3">
              <span>프로필 사진</span>
              <PaperButton
                variant="line"
                size="sm"
                disabled={uploading}
                onClick={() => {
                  if (!guard()) fileInputRef.current?.click();
                }}
              >
                {uploading ? "올리는 중…" : "바꾸기"}
              </PaperButton>
            </div>
            {uploadError && (
              <p role="alert" className="py-2 text-xs text-error">
                사진을 올리지 못했어요. 다시 시도해 주세요.
              </p>
            )}

            {/* 알림은 디스코드 연결 멤버(#105)와 둘러보기에서 보인다. */}
            {(member.discord_linked || IS_DEMO) && (
              <div className="py-3">
                <p className="mb-2 text-xs text-paper-soft">
                  새 댓글을 디스코드 DM으로 알려드려요.
                </p>
                <div className="grid gap-3">
                  {commentDmPreferences.map(({ key, label }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-4"
                    >
                      <span id={`${key}-label`}>{label}</span>
                      <PaperSwitch
                        checked={member[key]}
                        labelledBy={`${key}-label`}
                        disabled={savingNotify}
                        onChange={(next) => {
                          if (!guard()) void handleNotifyToggle(key, next);
                        }}
                      />
                    </div>
                  ))}
                </div>
                {notifyError && (
                  <p role="alert" className="mt-3 text-xs text-error">
                    설정을 저장하지 못했어요. 다시 시도해 주세요.
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-3">
              <span className="min-w-0 truncate text-paper-soft">
                {member.email}
              </span>
              {IS_DEMO ? (
                <a href="/" className={paperButtonClass("line", "sm")}>
                  나가기
                </a>
              ) : (
                <PaperButton variant="line" size="sm" onClick={onLogout}>
                  로그아웃
                </PaperButton>
              )}
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </Card>
      </div>

      <PaperDialog
        open={cropSrc !== null}
        onClose={() => setCropSrc(null)}
        title="프로필 사진 편집"
      >
        {cropSrc && (
          <AvatarCropModal
            imageSrc={cropSrc}
            onConfirm={(blob) => void handleCropConfirm(blob)}
            onCancel={() => setCropSrc(null)}
          />
        )}
      </PaperDialog>
    </div>
  );
}
