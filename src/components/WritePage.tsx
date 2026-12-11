import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type {
  AvatarConfig,
  Retrospective,
  RetrospectiveBody,
  SessionQuestions,
} from "../types";
import { DEFAULT_AVATAR } from "../lib/avatar";
import {
  getCurrentSession,
  getWriteHeading,
  getWriteSessionOptions,
} from "../lib/write-session";
import EmotionPicker from "./EmotionPicker";
import FaceField from "./FaceField";
import EmotionBlob from "./EmotionBlob";
import PageHeader from "./paper/PageHeader";
import PaperButton from "./paper/PaperButton";
import PaperDialog from "./paper/PaperDialog";
import PaperField from "./paper/PaperField";
import { paperReadingClass } from "./paper/reading";
import type { CssVars } from "./record/cssVars";
import QuestionBubble from "./record/QuestionBubble";

interface WritePageProps {
  memberId: string;
  defaultSession?: string;
  sessionQuestions: SessionQuestions;
  onSave: () => void;
}

function ToolbarButton({
  active,
  disabled,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      aria-pressed={active}
      // 눌러도 에디터의 커서와 선택이 그대로 남도록 포커스를 가져가지 않는다
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`min-h-9 rounded-paper-pill px-3 font-paper-title text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-paper-ink disabled:cursor-not-allowed disabled:opacity-40 md:min-h-8 ${
        active
          ? "bg-paper-ink text-paper-white"
          : "text-paper-soft hover:bg-paper-context hover:text-paper-ink"
      }`}
    >
      {children}
    </button>
  );
}

export default function WritePage({
  memberId,
  defaultSession,
  sessionQuestions,
  onSave,
}: WritePageProps) {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id?: string }>();
  const [title, setTitle] = useState("");
  const currentSession = defaultSession ?? getCurrentSession(new Date());
  const [session, setSession] = useState(currentSession);
  // 수정 중인 글의 회차. 목록 밖이어도 선택지에 남긴다
  const [editSession, setEditSession] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadingArticle, setLoadingArticle] = useState(!!editId);
  const [loadError, setLoadError] = useState(false);
  const [pendingContent, setPendingContent] = useState<object | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const handleImageFileRef = useRef<((file: File) => Promise<void>) | null>(
    null,
  );

  // 감정 아바타 선택 — 신규 작성 시 저장 후 표시
  const [avatarPhase, setAvatarPhase] = useState(false);
  const [avatar, setAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [savedArticleId, setSavedArticleId] = useState<string | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);
  // 수정 중인 글의 얼굴. 수정 완료를 눌러야 저장된다
  const [editAvatar, setEditAvatar] = useState<AvatarConfig | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: "회고 글을 작성하세요..." }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    editorProps: {
      attributes: {
        class: "tiptap min-h-[360px] focus:outline-none",
      },
      handlePaste(_view, event) {
        const items = Array.from(event.clipboardData?.items ?? []);
        const imageFiles = items
          .filter((i) => i.type.startsWith("image/"))
          .map((i) => i.getAsFile())
          .filter((f): f is File => f !== null);
        if (!imageFiles.length) return false;
        event.preventDefault();
        imageFiles.forEach((file) => {
          handleImageFileRef.current?.(file).catch((err) => {
            setError(err instanceof Error ? err.message : "이미지 업로드 실패");
          });
        });
        return true;
      },
    },
  });

  // 편집 모드: 기존 글 로드
  useEffect(() => {
    if (!editId) return;
    supabase
      .from("checkin_retrospectives")
      .select("title, session, content_markdown, avatar")
      .eq("id", editId)
      .single()
      .overrideTypes<
        Pick<Retrospective, "title" | "session" | "avatar"> &
          Pick<RetrospectiveBody, "content_markdown">,
        { merge: false }
      >()
      .then(({ data, error }) => {
        setLoadingArticle(false);
        if (error || !data) {
          setLoadError(true);
          return;
        }
        setTitle(data.title);
        setSession(data.session);
        setEditSession(data.session);
        setEditAvatar(data.avatar);
        try {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument -- 기존 편집기 문서는 Tiptap의 기존 파서로 전달한다.
          setPendingContent(JSON.parse(data.content_markdown));
        } catch {
          /* no-op */
        }
      });
  }, [editId]);

  // 에디터가 준비된 후 내용 주입
  useEffect(() => {
    if (!editor || !pendingContent) return;
    editor.commands.setContent(pendingContent);
    setPendingContent(null);
  }, [editor, pendingContent]);

  const handleImageFile = async (file: File) => {
    const ext = file.name.split(".").pop() ?? "png";
    const uuid = crypto.randomUUID();
    const path = `write-editor/${memberId}/${uuid}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("checkin-images")
      .upload(path, file);
    if (uploadError) throw new Error(uploadError.message);
    const { data } = supabase.storage.from("checkin-images").getPublicUrl(path);
    editor?.chain().focus().setImage({ src: data.publicUrl }).run();
  };
  handleImageFileRef.current = handleImageFile;

  const handleSetLink = () => {
    const { href }: { href?: string | null } =
      editor?.getAttributes("link") ?? {};
    const prev = href ?? "";
    const url = window.prompt("링크 URL을 입력하세요", prev);
    if (url === null) return;
    if (url === "") {
      editor?.chain().focus().unsetLink().run();
    } else {
      editor?.chain().focus().setLink({ href: url }).run();
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError("제목을 입력해주세요");
      return;
    }
    if (!editor || editor.isEmpty) {
      setError("내용을 입력해주세요");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const content_html = editor.getHTML();
      const content_markdown = JSON.stringify(editor.getJSON());

      if (editId) {
        const { error: updateError } = await supabase
          .from("checkin_retrospectives")
          .update({
            title: title.trim(),
            session,
            content_html,
            content_markdown,
            ...(editAvatar && { avatar: editAvatar }),
          })
          .eq("id", editId);
        if (updateError) throw new Error(updateError.message);
        onSave();
        void navigate("/");
      } else {
        const { data: inserted, error: insertError } = await supabase
          .from("checkin_retrospectives")
          .insert({
            member_id: memberId,
            title: title.trim(),
            session,
            content_type: "written",
            content_html,
            content_markdown,
            source_url: null,
            source_type: "other",
            presentation_order: Math.floor(Math.random() * 1000) + 1,
          })
          .select("id")
          .single()
          .overrideTypes<Pick<Retrospective, "id">, { merge: false }>();
        if (insertError) throw new Error(insertError.message);
        setSavedArticleId(inserted.id);
        setAvatarPhase(true);
        setSaving(false);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
      setSaving(false);
    }
  };

  const handleConfirmAvatar = async () => {
    if (!savedArticleId) return;
    setSavingAvatar(true);
    try {
      const { error: updateError } = await supabase
        .from("checkin_retrospectives")
        .update({ avatar })
        .eq("id", savedArticleId);
      if (updateError) throw new Error(updateError.message);
      onSave();
      void navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
      setSavingAvatar(false);
    }
  };

  const handleImageInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await handleImageFile(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "이미지 업로드 실패");
    }
    e.target.value = "";
  };

  const sessionOptions = getWriteSessionOptions(currentSession, editSession);
  const heading = getWriteHeading(session);
  const monthStyle: CssVars | undefined = heading.meetingMonth
    ? { "--mc": `var(--color-month-${heading.meetingMonth})` }
    : undefined;
  const question = sessionQuestions[session.trim()];

  // 새 글은 저장된 뒤 얼굴을 고르는 중이다. 닫으면 얼굴 없이 기록으로 돌아간다
  const skipAvatar = () => {
    onSave();
    void navigate("/");
  };

  return (
    <div className="h-full overflow-y-auto bg-paper-bg">
      <PaperDialog
        open={avatarPhase}
        onClose={skipAvatar}
        title="이번 달 나의 감정은?"
      >
        <p className="mb-4 text-sm text-paper-soft">
          글에 표시될 캐릭터를 자유롭게 꾸며보세요
        </p>
        {/* 미리보기 고정 */}
        <div className="flex justify-center border-b border-paper-line pb-4">
          <EmotionBlob avatar={avatar} size={72} />
        </div>
        <div className="max-h-[300px] overflow-y-auto">
          <EmotionPicker value={avatar} onChange={setAvatar} />
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-paper-day bg-error/10 px-3 py-2 text-sm text-error"
          >
            {error}
          </p>
        )}
        <PaperButton
          onClick={() => void handleConfirmAvatar()}
          disabled={savingAvatar}
          className="mt-5 w-full"
        >
          {savingAvatar ? "저장 중..." : "완료"}
        </PaperButton>
      </PaperDialog>

      <div className="mx-auto max-w-[820px] px-4 pb-24 md:px-6">
        {/* 상단 바 */}
        <div className="sticky top-0 z-20 -mx-4 flex items-center gap-2 bg-paper-bg px-4 py-3 md:-mx-6 md:px-6">
          <PaperButton
            variant="line"
            size="sm"
            onClick={() => void navigate("/")}
          >
            ← 뒤로
          </PaperButton>
          <div className="flex-1" />
          {error && !avatarPhase && (
            <span role="alert" className="text-[13px] text-error">
              {error}
            </span>
          )}
          <PaperButton
            onClick={() => void handleSave()}
            disabled={saving || loadingArticle || loadError}
          >
            {saving ? "저장 중..." : editId ? "수정 완료" : "저장"}
          </PaperButton>
        </div>

        {loadError && (
          <p role="alert" className="px-4 py-20 text-center text-sm text-error">
            수정할 글을 불러오지 못했어요.
          </p>
        )}
        <section
          aria-label="회고 쓰기"
          hidden={loadError}
          style={monthStyle}
          className="rounded-paper-reader bg-paper-card px-5 py-6 md:px-8 md:py-8"
        >
          <PageHeader
            title={
              <>
                {heading.meetingMonth && (
                  <span
                    aria-hidden="true"
                    className="mr-2.5 inline-block size-3 rounded-full bg-(--mc) align-middle"
                  />
                )}
                {heading.text}
              </>
            }
            description="저장하면 그 모임 달의 기록에 카드로 올라가요"
          />
          {loadingArticle ? (
            <div className="py-10 text-center text-sm text-paper-soft">
              불러오는 중...
            </div>
          ) : null}
          {/* 제목 */}
          <input
            type="text"
            aria-label="제목"
            placeholder="제목을 입력하세요"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border-none bg-transparent font-paper-title text-[28px] leading-[1.3] font-bold tracking-[-0.02em] text-paper-ink placeholder:text-paper-faint focus:outline-none"
          />

          {/* 회차 */}
          <div className="mt-4 w-full sm:w-56">
            <PaperField
              as="select"
              label="회차"
              value={session}
              onChange={(e) => setSession(e.target.value)}
            >
              {sessionOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </PaperField>
          </div>
          {editId && !loadingArticle && (
            <div className="mt-4">
              <FaceField value={editAvatar} onChange={setEditAvatar} />
            </div>
          )}
          {question && (
            <div className="mt-5 mb-1">
              <QuestionBubble question={question} />
              <p className="mt-3.5 text-[13px] text-paper-soft">
                회고와 함께, 또는 이 질문에 한 줄만 남겨도 괜찮아요
              </p>
            </div>
          )}

          {/* 툴바 */}
          <div
            role="toolbar"
            aria-label="글 서식"
            className="sticky top-16 z-10 mt-6 flex flex-wrap items-center gap-0.5 rounded-paper-card border border-paper-line bg-paper-white p-1 shadow-[0_6px_14px_-10px_rgba(36,31,26,0.35)] md:rounded-paper-pill"
          >
            <ToolbarButton
              active={editor?.isActive("bold")}
              onClick={() => editor?.chain().focus().toggleBold().run()}
              title="굵게 (Ctrl+B)"
            >
              <strong>B</strong>
            </ToolbarButton>
            <ToolbarButton
              active={editor?.isActive("italic")}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              title="기울임 (Ctrl+I)"
            >
              <em>I</em>
            </ToolbarButton>
            <ToolbarButton
              active={editor?.isActive("underline")}
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              title="밑줄 (Ctrl+U)"
            >
              <span className="underline">U</span>
            </ToolbarButton>

            <span aria-hidden="true" className="mx-1 h-4 w-px bg-paper-line" />

            <ToolbarButton
              active={editor?.isActive("heading", { level: 1 })}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 1 }).run()
              }
              title="제목 1"
            >
              H1
            </ToolbarButton>
            <ToolbarButton
              active={editor?.isActive("heading", { level: 2 })}
              onClick={() =>
                editor?.chain().focus().toggleHeading({ level: 2 }).run()
              }
              title="제목 2"
            >
              H2
            </ToolbarButton>

            <span aria-hidden="true" className="mx-1 h-4 w-px bg-paper-line" />

            <ToolbarButton
              active={editor?.isActive("bulletList")}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              title="글머리 기호"
            >
              • 목록
            </ToolbarButton>
            <ToolbarButton
              active={editor?.isActive("orderedList")}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              title="번호 목록"
            >
              1. 목록
            </ToolbarButton>

            <span aria-hidden="true" className="mx-1 h-4 w-px bg-paper-line" />

            <ToolbarButton
              active={editor?.isActive("link")}
              onClick={handleSetLink}
              title="링크"
            >
              링크
            </ToolbarButton>
            <ToolbarButton
              onClick={() => imageInputRef.current?.click()}
              title="이미지 업로드"
            >
              이미지
            </ToolbarButton>
          </div>

          {/* 에디터: 읽기 화면 본문과 같은 글꼴·크기·줄 간격 */}
          <div className={`mt-6 ${paperReadingClass}`}>
            <EditorContent editor={editor} />
          </div>
        </section>
      </div>

      {/* 숨겨진 파일 입력 */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => void handleImageInputChange(event)}
      />
    </div>
  );
}
