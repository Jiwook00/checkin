import { useState, useEffect } from "react";
import type { AvatarConfig, Retrospective } from "../types";
import FaceField from "./FaceField";
import PaperButton from "./paper/PaperButton";
import PaperDialog from "./paper/PaperDialog";
import PaperField from "./paper/PaperField";
import PaperNotice from "./paper/PaperNotice";

interface EditArticleModalProps {
  isOpen: boolean;
  article: Retrospective | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    session: string;
    avatar?: AvatarConfig;
  }) => Promise<void>;
}

export default function EditArticleModal({
  isOpen,
  article,
  onClose,
  onSubmit,
}: EditArticleModalProps) {
  const [title, setTitle] = useState("");
  const [session, setSession] = useState("");
  const [avatar, setAvatar] = useState<AvatarConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (article) {
      setTitle(article.title);
      setSession(article.session);
      setAvatar(article.avatar);
    }
  }, [article]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // 고르지 않은 글은 avatar를 보내지 않아 null로 남는다
      await onSubmit({ title, session, ...(avatar && { avatar }) });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "수정에 실패했습니다");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError("");
    onClose();
  };

  return (
    <PaperDialog
      open={isOpen && article !== null}
      onClose={handleClose}
      title="회고 글 수정"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <PaperField
          label="제목"
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <PaperField
          label="회차"
          type="text"
          required
          placeholder="2026-02"
          value={session}
          onChange={(e) => setSession(e.target.value)}
        />

        <FaceField value={avatar} onChange={setAvatar} />

        {error && <PaperNotice tone="error" title={error} />}

        <PaperButton type="submit" disabled={loading} className="w-full">
          {loading ? "저장 중..." : "저장"}
        </PaperButton>
      </form>
    </PaperDialog>
  );
}
