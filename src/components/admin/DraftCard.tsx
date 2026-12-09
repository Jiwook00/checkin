import { useId, useMemo, useState, type ReactNode } from "react";
import type {
  AvatarConfig,
  ReminderDraft,
  ReminderDraftStatus,
} from "../../types";
import type { ReviewInput } from "../../lib/reminder-drafts";
import { mailFileName, renderDraftHtml } from "../../lib/reminder-mail";
import EmotionBlob from "../EmotionBlob";
import PaperButton from "../paper/PaperButton";
import PaperField from "../paper/PaperField";
import Chip, { type ChipTone } from "./Chip";

const STATUS_LABEL: Record<ReminderDraftStatus, string> = {
  draft: "검토 전",
  approved: "승인",
  edited: "수정 승인",
  rejected: "반려",
};

const STATUS_TONE: Record<ReminderDraftStatus, ChipTone> = {
  draft: "neutral",
  approved: "outline",
  edited: "outline",
  rejected: "error",
};

const RULE_LABEL: Record<string, string> = {
  json: "형식",
  callback_match: "콜백·재료 일치",
  form: "구간 형식",
  voice: "말끝",
  banned: "금지 표현",
};

const SOURCE_LABEL: Record<ReminderDraft["input"]["source"]["state"], string> =
  {
    normal: "직전 회고 정상",
    ambiguous: "직전 회고 모호 (짧거나 일부만 읽힘)",
    failed: "직전 회고 본문 없음",
    none: "직전 회차 글 없음",
  };

function failedRules(draft: ReminderDraft) {
  return Object.entries(draft.rule_scores).filter(([, s]) => s.value < 1);
}

export function DraftStatusBadge({ draft }: { draft: ReminderDraft }) {
  return (
    <Chip tone={STATUS_TONE[draft.status]}>{STATUS_LABEL[draft.status]}</Chip>
  );
}

export function RuleFailBadge({ draft }: { draft: ReminderDraft }) {
  const failed = failedRules(draft).length;
  if (failed === 0) return null;
  return <Chip tone="warn">규칙 {failed}건 걸림</Chip>;
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="mb-1.5 font-paper-title text-[13px] font-semibold text-paper-soft">
      {children}
    </p>
  );
}

function MailPreview({ draft }: { draft: ReminderDraft }) {
  const [copied, setCopied] = useState(false);
  const text = draft.edited_mail ?? draft.mail ?? "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // 클립보드 권한이 없으면 텍스트를 직접 선택해서 복사한다
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <Label>{draft.edited_mail ? "메일 (수정본)" : "메일"}</Label>
        <PaperButton
          variant="line"
          size="sm"
          onClick={() => void copy()}
          disabled={!text}
        >
          {copied ? "복사됨" : "평문 복사"}
        </PaperButton>
      </div>
      {text ? (
        <pre className="rounded-paper-field border border-paper-line bg-paper-white p-3.5 font-sans text-sm leading-relaxed break-words whitespace-pre-wrap text-paper-ink">
          {text}
        </pre>
      ) : (
        <p className="rounded-paper-field bg-paper-context px-3.5 py-2.5 text-sm text-error">
          모델 응답을 읽지 못해 메일이 만들어지지 않았어요. 다시 생성해 주세요.
        </p>
      )}
    </div>
  );
}

function Materials({ draft }: { draft: ReminderDraft }) {
  const { materials, dropped, source } = draft.input;
  const picked = draft.output?.result?.callbackItem ?? 0;
  return (
    <div>
      <Label>
        {SOURCE_LABEL[source.state]}
        {dropped > 0 && ` · 근거 검증 탈락 ${dropped}개`}
      </Label>
      {materials.length === 0 ? (
        <p className="rounded-paper-field bg-paper-context px-3.5 py-2.5 text-sm text-paper-soft">
          고른 재료 없음 — 콜백 없이 생성
        </p>
      ) : (
        <ul className="space-y-1.5">
          {materials.map((m, i) => (
            <li
              key={m.evidence}
              className={`rounded-paper-field px-3.5 py-2.5 text-sm ${
                picked === i + 1
                  ? "border border-paper-ink bg-paper-white text-paper-ink"
                  : "bg-paper-context text-paper-soft"
              }`}
            >
              <span className="mr-1.5 text-xs font-semibold uppercase text-paper-soft">
                {m.kind}
                {picked === i + 1 && " · 고름"}
              </span>
              “{m.evidence}”
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Rules({ draft }: { draft: ReminderDraft }) {
  const entries = Object.entries(draft.rule_scores);
  return (
    <div>
      <Label>규칙 채점</Label>
      <div className="flex flex-wrap gap-1.5">
        {entries.map(([key, s]) => (
          <Chip key={key} tone={s.value >= 1 ? "neutral" : "error"}>
            {s.value >= 1 ? "✓" : "✕"} {RULE_LABEL[key] ?? key}
          </Chip>
        ))}
      </div>
      {failedRules(draft).map(([key, s]) => (
        <p key={key} className="mt-1.5 text-[13px] text-error">
          {RULE_LABEL[key] ?? key}: {s.reason}
        </p>
      ))}
    </div>
  );
}

function Meta({ draft }: { draft: ReminderDraft }) {
  return (
    <p className="text-xs text-paper-soft">
      {draft.model} · 프롬프트 {draft.prompt_sha256.slice(0, 8)} · 토큰{" "}
      {draft.tokens_in.toLocaleString()} / {draft.tokens_out.toLocaleString()} ·{" "}
      {(draft.latency_ms / 1000).toFixed(1)}초
    </p>
  );
}

function ReviewActions({
  draft,
  onReview,
}: {
  draft: ReminderDraft;
  onReview: (review: ReviewInput) => Promise<string | null>;
}) {
  const [mode, setMode] = useState<"idle" | "edit" | "reject">("idle");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = draft.edited_mail ?? draft.mail ?? "";

  const submit = async (review: ReviewInput) => {
    setBusy(true);
    setError(null);
    const message = await onReview(review);
    setBusy(false);
    if (message) setError(message);
    else setMode("idle");
  };

  const open = (next: "edit" | "reject") => {
    setText(current);
    setNote("");
    setError(null);
    setMode(next);
  };

  if (draft.status !== "draft") {
    // 되돌리면 edited_mail · review_note가 지워져 사람 라벨(평가 데이터)이 사라진다.
    // 지울 게 없는 '승인'만 발송 전에 되돌릴 수 있고, 수정·반려는 '다시 생성'으로 새 초안을 만든다
    const canRevert = draft.status === "approved" && !draft.sent_at;
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-paper-soft">
          {draft.review_note ? `사유: ${draft.review_note}` : "검토 완료"}
          {!canRevert && draft.status === "rejected" && (
            <span className="block text-[13px]">
              기록을 남기려고 되돌리지 않아요. 다시 만들려면 “다시 생성”을
              눌러요.
            </span>
          )}
        </p>
        {canRevert && (
          <PaperButton
            variant="line"
            size="sm"
            disabled={busy}
            onClick={() => void submit({ status: "draft" })}
          >
            다시 검토
          </PaperButton>
        )}
      </div>
    );
  }

  if (mode !== "idle") {
    const isEdit = mode === "edit";
    const canSubmit = isEdit
      ? text.trim().length > 0 && text !== current
      : note.trim().length > 0;
    return (
      <div className="space-y-3">
        {isEdit ? (
          <PaperField
            as="textarea"
            label="메일 수정"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
          />
        ) : null}
        <PaperField
          label={isEdit ? "수정 메모" : "반려 사유"}
          required={!isEdit}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          hint={
            isEdit
              ? "무엇을 왜 고쳤는지 (선택, 나중에 평가 데이터가 돼요)"
              : "필수예요. 나중에 평가 데이터가 돼요"
          }
          error={error}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <PaperButton variant="line" onClick={() => setMode("idle")}>
            취소
          </PaperButton>
          <PaperButton
            disabled={!canSubmit || busy}
            onClick={() =>
              void submit(
                isEdit
                  ? { status: "edited", editedMail: text, note }
                  : { status: "rejected", note },
              )
            }
          >
            {isEdit ? "수정 승인" : "반려"}
          </PaperButton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-right text-[13px] text-error">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <PaperButton variant="line" onClick={() => open("reject")}>
          반려
        </PaperButton>
        <PaperButton
          variant="line"
          onClick={() => open("edit")}
          disabled={!current}
        >
          수정
        </PaperButton>
        <PaperButton
          disabled={busy || !draft.mail}
          onClick={() => void submit({ status: "approved" })}
        >
          승인
        </PaperButton>
      </div>
    </div>
  );
}

// 렌더된 갈피 메일(HTML)을 내보낸다. 열기 → 전체 복사해 메일 앱에 붙이는 흐름이 기본이고,
// HTML 복사는 클립보드에 text/html과 text/plain을 함께 넣는다
function HtmlExportActions({
  draft,
  nickname,
}: {
  draft: ReminderDraft;
  nickname: string;
}) {
  const [copied, setCopied] = useState(false);
  const rendered = useMemo(() => renderDraftHtml(draft), [draft]);

  const makeUrl = (html: string) =>
    URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));

  const open = () => {
    if (!rendered.ok) return;
    const url = makeUrl(rendered.html);
    window.open(url, "_blank");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const download = () => {
    if (!rendered.ok) return;
    const url = makeUrl(rendered.html);
    const link = document.createElement("a");
    link.href = url;
    link.download = mailFileName(draft, nickname);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copyHtml = async () => {
    if (!rendered.ok) return;
    const plain = draft.edited_mail ?? draft.mail ?? "";
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([rendered.html], { type: "text/html" }),
          "text/plain": new Blob([plain], { type: "text/plain" }),
        }),
      ]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // 클립보드 권한이 없으면 '브라우저에서 열기'로 열어 전체 복사한다
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>HTML 메일</Label>
        <div className="flex flex-wrap gap-1.5">
          <PaperButton
            variant="line"
            size="sm"
            onClick={open}
            disabled={!rendered.ok}
          >
            브라우저에서 열기
          </PaperButton>
          <PaperButton
            variant="line"
            size="sm"
            onClick={download}
            disabled={!rendered.ok}
          >
            HTML 다운로드
          </PaperButton>
          <PaperButton
            variant="line"
            size="sm"
            onClick={() => void copyHtml()}
            disabled={!rendered.ok}
          >
            {copied ? "복사됨" : "HTML 복사"}
          </PaperButton>
        </div>
      </div>
      {!rendered.ok && (
        <p className="text-[13px] text-error">{rendered.reason}</p>
      )}
    </div>
  );
}

const SENT_FORMAT = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// 승인된 초안만 보낸 것으로 표시한다. 복사와 별개다: 복사한다고 보낸 것은 아니고, 표시해야 발송 기록이 DB에 남는다
function SendActions({
  draft,
  onSend,
}: {
  draft: ReminderDraft;
  onSend: (sent: boolean) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (sent: boolean) => {
    setBusy(true);
    setError(null);
    const message = await onSend(sent);
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <div className="space-y-1.5">
      {error && <p className="text-right text-[13px] text-error">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-paper-soft">
          {draft.sent_at
            ? `발송됨 · ${SENT_FORMAT.format(new Date(draft.sent_at))}`
            : "직접 보낸 뒤 눌러 기록해요"}
        </p>
        <PaperButton
          variant={draft.sent_at ? "line" : "ink"}
          size={draft.sent_at ? "sm" : "md"}
          disabled={busy}
          onClick={() => void submit(!draft.sent_at)}
        >
          {draft.sent_at ? "표시 취소" : "발송함으로 표시"}
        </PaperButton>
      </div>
    </div>
  );
}

interface DraftCardProps {
  nickname: string;
  // 이름 옆 얼굴(그 멤버의 가장 최근 글). 없으면 이름만 보인다
  avatar?: AvatarConfig;
  draft?: ReminderDraft;
  // 이번 회차에 이미 쓴 멤버. 리마인더를 만들지 않는다
  written: boolean;
  generating: boolean;
  onGenerate: () => void;
  // 실패하면 사유 문자열을 돌려준다
  onReview: (
    draft: ReminderDraft,
    review: ReviewInput,
  ) => Promise<string | null>;
  onSend: (draft: ReminderDraft, sent: boolean) => Promise<string | null>;
}

export default function DraftCard({
  nickname,
  avatar,
  draft,
  written,
  generating,
  onGenerate,
  onReview,
  onSend,
}: DraftCardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="rounded-paper-card bg-paper-card p-5 md:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {avatar && (
            <EmotionBlob avatar={avatar} size={32} className="shrink-0" />
          )}
          <h3
            id={titleId}
            className="font-paper-title text-lg font-bold text-paper-ink"
          >
            {nickname}
          </h3>
          {written ? (
            <Chip>이미 씀</Chip>
          ) : draft ? (
            <>
              <DraftStatusBadge draft={draft} />
              {draft.sent_at && <Chip tone="ink">발송됨</Chip>}
              <RuleFailBadge draft={draft} />
            </>
          ) : (
            <Chip tone="outline">생성 전</Chip>
          )}
        </div>
        {/* 이미 보낸 멤버는 다시 만들지 않는다 (새 초안이 최신으로 보이면 발송 기록이 가려진다) */}
        {!written && !draft?.sent_at && (
          <PaperButton
            variant="line"
            size="sm"
            disabled={generating}
            onClick={onGenerate}
          >
            {generating ? "생성 중…" : draft ? "다시 생성" : "생성"}
          </PaperButton>
        )}
      </div>

      {written ? (
        <p className="rounded-paper-field bg-paper-context px-3.5 py-2.5 text-sm text-paper-soft">
          이번 회차 회고를 이미 써서 리마인더를 만들지 않아요.
        </p>
      ) : !draft ? (
        <p className="rounded-paper-field bg-paper-context px-3.5 py-2.5 text-sm text-paper-soft">
          아직 초안이 없어요.
        </p>
      ) : (
        <div className="space-y-4">
          <MailPreview draft={draft} />
          <Materials draft={draft} />
          <Rules draft={draft} />
          <Meta draft={draft} />
          <div className="border-t border-paper-line pt-4">
            <ReviewActions
              key={draft.id + draft.status}
              draft={draft}
              onReview={(review) => onReview(draft, review)}
            />
          </div>
          {(draft.status === "approved" || draft.status === "edited") && (
            <div className="space-y-3 border-t border-paper-line pt-4">
              <HtmlExportActions draft={draft} nickname={nickname} />
              <SendActions
                draft={draft}
                onSend={(sent) => onSend(draft, sent)}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
