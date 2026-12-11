import { useEffect, useRef, useState } from "react";
import { preloadOn } from "../lib/screens";
import { useNavigate } from "react-router-dom";
import type {
  AddArticleForm,
  AddArticleResult,
  AvatarConfig,
  SessionQuestions,
} from "../types";
import { parseErrorMessage } from "../lib/parse-errors";
import { DEFAULT_AVATAR } from "../lib/avatar";
import EmotionPicker from "./EmotionPicker";
import EmotionBlob from "./EmotionBlob";
import QuestionBubble from "./record/QuestionBubble";
import type { CssVars } from "./record/cssVars";
import { getMeetingMonth } from "../lib/record";
import PaperButton from "./paper/PaperButton";
import PaperDialog from "./paper/PaperDialog";
import PaperField from "./paper/PaperField";
import PaperNotice from "./paper/PaperNotice";

interface AddArticleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    form: AddArticleForm,
    setStatus: (s: string) => void,
  ) => Promise<AddArticleResult>;
  onSaveAvatar: (articleId: string, avatar: AvatarConfig) => Promise<void>;
  defaultSession?: string;
  sessionQuestions: SessionQuestions;
}

// 방식 선택 칸 하나
function ChoiceCard({
  title,
  description,
  onClick,
  preloadPath,
}: {
  title: string;
  description: string;
  onClick: () => void;
  /** 손을 올리면 그 화면의 코드를 미리 받는다 */
  preloadPath?: string;
}) {
  return (
    <button
      type="button"
      {...(preloadPath ? preloadOn(preloadPath) : {})}
      onClick={onClick}
      className="w-full rounded-paper-card border border-paper-line bg-paper-card px-4 py-4 text-left transition-colors hover:border-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
    >
      <p className="font-paper-title text-[15px] font-semibold">{title}</p>
      <p className="mt-0.5 text-[13px] leading-relaxed text-paper-soft">
        {description}
      </p>
    </button>
  );
}

function getCurrentSession(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function AddArticleModal({
  isOpen,
  onClose,
  onSubmit,
  onSaveAvatar,
  defaultSession,
  sessionQuestions,
}: AddArticleModalProps) {
  const navigate = useNavigate();
  const sessionInit = defaultSession ?? getCurrentSession();
  const [form, setForm] = useState<AddArticleForm>({
    title: "",
    source_url: "",
    session: sessionInit,
  });
  const [status, setStatus] = useState("등록 중...");
  const [error, setError] = useState<{ title: string; detail?: string } | null>(
    null,
  );
  const [parseError, setParseError] = useState<string | null>(null);

  const [phase, setPhase] = useState<"choose" | "form" | "game">("choose");
  const [avatar, setAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [apiResult, setApiResult] = useState<AddArticleResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);

  const generationRef = useRef(0);
  const saveInitiated = useRef(false);

  useEffect(() => {
    if (!isOpen) setSaving(false);
  }, [isOpen]);

  const handleConfirmAvatar = async () => {
    if (!apiResult || saveInitiated.current) return;
    saveInitiated.current = true;
    setSaving(true);
    try {
      await onSaveAvatar(apiResult.articleId, avatar);
      if (apiResult.parseError) {
        setParseError(apiResult.parseError);
        setPhase("form");
      } else {
        setCompleted(true);
      }
    } catch (err) {
      setError({
        title: "저장에 실패했습니다",
        detail: err instanceof Error ? err.message : undefined,
      });
      setPhase("form");
    } finally {
      setSaving(false);
    }
  };

  const resetState = () => {
    setAvatar(DEFAULT_AVATAR);
    setApiResult(null);
    setSaving(false);
    setCompleted(false);
    setStatus("등록 중...");
    saveInitiated.current = false;
  };

  const handleClose = () => {
    generationRef.current++;
    setParseError(null);
    setError(null);
    setPhase("choose");
    resetState();
    setForm({
      title: "",
      source_url: "",
      session: defaultSession ?? getCurrentSession(),
    });
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPhase("game");
    resetState();

    const myGeneration = ++generationRef.current;
    onSubmit(form, setStatus)
      .then((result) => {
        if (generationRef.current === myGeneration) {
          setApiResult(result);
        }
      })
      .catch((err) => {
        if (generationRef.current === myGeneration) {
          setError({
            title: "등록에 실패했습니다",
            detail: err instanceof Error ? err.message : undefined,
          });
          setPhase("form");
        }
      });
  };

  const errorNotice = error && (
    <PaperNotice tone="error" title={error.title}>
      {error.detail}
    </PaperNotice>
  );
  const meetingMonth = getMeetingMonth(form.session.trim());
  const question = sessionQuestions[form.session.trim()];

  return (
    <PaperDialog
      open={isOpen}
      onClose={handleClose}
      title={phase === "game" ? "이번 달 나의 감정은?" : "글 등록 방식 선택"}
    >
      {phase === "choose" ? (
        <div className="space-y-3">
          <ChoiceCard
            title="링크로 등록"
            description="노션, 블로그 등 외부 URL을 붙여넣어 등록합니다"
            onClick={() => setPhase("form")}
          />
          <ChoiceCard
            title="직접 작성"
            description="에디터에서 바로 회고 글을 작성합니다"
            preloadPath="/write"
            onClick={() => {
              handleClose();
              void navigate("/write");
            }}
          />
        </div>
      ) : parseError ? (
        <div className="space-y-4">
          <PaperField
            label="링크"
            readOnly
            tabIndex={-1}
            value={form.source_url}
            className="opacity-60"
          />
          <PaperNotice title="파싱 실패 · 링크만 저장됨">
            {parseErrorMessage(parseError)} 링크는 저장되었어요.
          </PaperNotice>
          <PaperButton onClick={handleClose} className="w-full">
            확인
          </PaperButton>
        </div>
      ) : phase === "game" ? (
        <>
          {/* 미리보기는 고정하고 파츠 선택만 스크롤한다 */}
          <div className="flex flex-col items-center gap-2 border-b border-paper-line pb-4">
            <EmotionBlob avatar={avatar} size={72} />
            <p className="text-[13px] text-paper-soft">
              기다리는 동안 이번 달 기분을 꾸며봐요
            </p>
          </div>

          <div className="max-h-[300px] overflow-y-auto">
            <EmotionPicker value={avatar} onChange={setAvatar} />
          </div>

          {errorNotice && <div className="mt-3">{errorNotice}</div>}

          {apiResult?.imageSaveFailed && (
            <div className="mt-3">
              <PaperNotice
                tone="error"
                title="글은 등록했지만 이미지 변경을 저장하지 못했어요."
              />
            </div>
          )}

          <div className="mt-4">
            {completed ? (
              <PaperButton onClick={handleClose} className="w-full">
                확인
              </PaperButton>
            ) : apiResult === null ? (
              /* API 처리 중 — 완료 버튼 비활성 */
              <div className="flex items-center gap-3">
                <div
                  role="status"
                  className="flex flex-1 items-center gap-2 text-[13px] text-paper-soft"
                >
                  <span
                    aria-hidden
                    className="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-paper-line border-t-paper-ink motion-reduce:animate-none"
                  />
                  {status}
                </div>
                <PaperButton disabled>완료</PaperButton>
              </div>
            ) : (
              /* API 완료 — 수동 확인 */
              <PaperButton
                onClick={() => void handleConfirmAvatar()}
                disabled={saving}
                className="w-full"
              >
                {saving ? "저장 중..." : "완료"}
              </PaperButton>
            )}
          </div>
        </>
      ) : (
        /* 글 등록 폼 */
        <form onSubmit={handleSubmit} className="space-y-4">
          <PaperField
            label="링크"
            type="url"
            required
            placeholder="https://notion.so/... 또는 https://xxx.tistory.com/..."
            value={form.source_url}
            onChange={(e) => setForm({ ...form, source_url: e.target.value })}
          />
          <PaperField
            label="제목"
            type="text"
            placeholder="회고 글 제목"
            hint="비워두면 자동 추출해요"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="space-y-3">
            <PaperField
              label="회차"
              type="text"
              required
              placeholder="2026-02"
              value={form.session}
              onChange={(e) => setForm({ ...form, session: e.target.value })}
            />
            {question && (
              <div
                style={
                  {
                    "--mc": `var(--color-month-${Number(meetingMonth?.slice(5) ?? 1)})`,
                  } as CssVars
                }
              >
                <QuestionBubble question={question} />
                <p className="mt-3 text-[13px] text-paper-soft">
                  회고와 함께, 또는 이 질문에 한 줄만 남겨도 괜찮아요
                </p>
              </div>
            )}
          </div>

          {errorNotice}

          <PaperButton type="submit" className="w-full">
            등록
          </PaperButton>
        </form>
      )}
    </PaperDialog>
  );
}
