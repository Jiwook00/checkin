import { useState, type ReactNode } from "react";
import {
  approveSessionQuestion,
  suggestQuestions,
  type QuestionSuggestion,
} from "../../lib/reminder-drafts";
import { QUESTION_BANK } from "../../lib/question-bank";
import type { SessionQuestions } from "../../types";
import PaperButton from "../paper/PaperButton";
import PaperField from "../paper/PaperField";

interface QuestionStepProps {
  session: string;
  memberId: string;
  sessionQuestions: SessionQuestions;
  onApproved: (session: string, question: string) => void;
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 font-paper-title text-sm font-semibold text-paper-soft">
      {children}
    </p>
  );
}

// ① 공통 질문: 이미 쓴 질문 보기, 뱅크에서 고르기, 직접 입력, 선택적 LLM 제안, 승인
export default function QuestionStep({
  session,
  memberId,
  sessionQuestions,
  onApproved,
}: QuestionStepProps) {
  const [text, setText] = useState("");
  const [suggestions, setSuggestions] = useState<QuestionSuggestion[] | null>(
    null,
  );
  const [suggesting, setSuggesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = sessionQuestions[session];
  // 이미 쓴 질문(다른 회차)을 최근 순으로
  const used = Object.entries(sessionQuestions)
    .filter(([s]) => s !== session)
    .sort(([a], [b]) => b.localeCompare(a));

  const suggest = async () => {
    setSuggesting(true);
    setError(null);
    const res = await suggestQuestions(session);
    setSuggesting(false);
    if (res.ok) setSuggestions(res.data);
    else setError(res.message);
  };

  const approve = async () => {
    setSaving(true);
    setError(null);
    const res = await approveSessionQuestion(session, text, memberId);
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onApproved(session, text.trim());
    setText("");
  };

  return (
    <section className="space-y-5 rounded-paper-card bg-paper-card p-5 md:p-6">
      <h2 className="font-paper-title text-lg font-bold text-paper-ink">
        이번 달 공통 질문
      </h2>

      {current && (
        <div className="rounded-paper-field bg-paper-context px-4 py-3">
          <p className="font-paper-title text-[13px] font-semibold text-paper-soft">
            {session} 회차 · 승인됨
          </p>
          <p className="mt-0.5 font-paper-title text-[15px] font-semibold text-paper-ink">
            {current}
          </p>
          <p className="mt-1 text-[13px] text-paper-soft">
            다른 질문을 승인하면 바뀌어요. 멤버가 이미 본 질문일 수 있어요.
          </p>
        </div>
      )}

      {used.length > 0 && (
        <div>
          <Label>이미 쓴 질문</Label>
          <ul className="divide-y divide-paper-line rounded-paper-field border border-paper-line">
            {used.map(([s, q]) => (
              <li
                key={s}
                className="flex gap-3 px-3.5 py-2.5 text-sm text-paper-ink"
              >
                <span className="w-14 shrink-0 text-paper-soft">{s}</span>
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <PaperField
          label={current ? "다른 질문으로 바꾸기" : `${session} 회차 질문`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="뱅크에서 고르거나 직접 입력해요"
          hint="승인하는 순간 글 등록 화면과 홈 배너에 보여요."
          error={error}
        />
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <PaperButton
            variant="line"
            onClick={() => void suggest()}
            disabled={suggesting}
          >
            {suggesting ? "제안 중…" : "LLM 제안"}
          </PaperButton>
          <PaperButton
            onClick={() => void approve()}
            disabled={!text.trim() || saving}
          >
            {saving ? "저장 중…" : "승인"}
          </PaperButton>
        </div>
      </div>

      <div>
        <Label>후보 뱅크</Label>
        <div className="flex flex-wrap gap-2">
          {QUESTION_BANK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setText(q)}
              className="rounded-paper-pill border border-paper-line bg-paper-card px-3.5 py-1.5 text-left font-paper-title text-[13px] font-medium text-paper-ink hover:border-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {suggestions && (
        <div>
          <Label>LLM 제안</Label>
          <ul className="space-y-2">
            {suggestions.map((s) => (
              <li key={s.question}>
                <button
                  type="button"
                  onClick={() => setText(s.question)}
                  className="w-full rounded-paper-field bg-paper-context px-4 py-3 text-left hover:bg-paper-menu focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
                >
                  <span className="block font-paper-title text-[15px] font-semibold text-paper-ink">
                    {s.question}
                  </span>
                  <span className="block text-[13px] text-paper-soft">
                    {s.reason}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
