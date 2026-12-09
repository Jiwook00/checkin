import type { AdminMember } from "../../lib/reminder-drafts";
import type { ReminderDraft } from "../../types";
import PaperButton from "../paper/PaperButton";
import PaperNotice from "../paper/PaperNotice";
import Chip from "./Chip";
import { DraftStatusBadge, RuleFailBadge } from "./DraftCard";

export type GenerateProgress =
  | { state: "running" }
  | { state: "done" }
  | { state: "error"; message: string };

interface GenerateStepProps {
  session: string;
  hasQuestion: boolean;
  members: AdminMember[];
  writtenIds: Set<string>;
  draftByMember: Map<string, ReminderDraft>;
  progress: Record<string, GenerateProgress>;
  busy: boolean;
  onGenerate: (memberIds: string[]) => void;
}

// ② 초안 생성: 아직 초안이 없는 대상 멤버를 멤버별로 따로 불러 만든다 (한 명이 실패해도 나머지는 남는다)
export default function GenerateStep({
  session,
  hasQuestion,
  members,
  writtenIds,
  draftByMember,
  progress,
  busy,
  onGenerate,
}: GenerateStepProps) {
  const targets = members.filter((m) => !writtenIds.has(m.id));
  const pending = targets.filter((m) => !draftByMember.has(m.id));
  const done = targets.length - pending.length;

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-paper-card bg-paper-card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-paper-title text-lg font-bold text-paper-ink">
            초안 생성
          </h2>
          <PaperButton
            disabled={!hasQuestion || busy || pending.length === 0}
            onClick={() => onGenerate(pending.map((m) => m.id))}
          >
            {busy
              ? "생성 중…"
              : pending.length === targets.length
                ? "초안 생성"
                : `남은 ${pending.length}명 생성`}
          </PaperButton>
        </div>

        {!hasQuestion && (
          <PaperNotice title={`${session} 회차에 승인된 공통 질문이 없어요.`}>
            ① 단계에서 먼저 승인해 주세요.
          </PaperNotice>
        )}

        <p className="text-sm text-paper-ink">
          대상 {targets.length}명 중 {done}명 생성됨 · 이미 쓴 멤버{" "}
          {members.length - targets.length}명 제외
        </p>
        <div className="flex gap-1">
          {targets.map((m) => (
            <div
              key={m.id}
              className={`h-1.5 flex-1 rounded-paper-pill ${
                draftByMember.has(m.id) ? "bg-paper-ink" : "bg-paper-line"
              }`}
            />
          ))}
        </div>
        <p className="text-[13px] leading-relaxed text-paper-soft">
          멤버마다 따로 불러서 한 명이 실패해도 나머지는 그대로 남아요. 다시
          생성하면 새 초안이 쌓이고 화면에는 가장 최근 것이 보여요.
        </p>
      </section>

      <section className="rounded-paper-card bg-paper-card p-5 md:p-6">
        <h2 className="mb-2 font-paper-title text-lg font-bold text-paper-ink">
          멤버별 상태
        </h2>
        <ul className="divide-y divide-paper-line">
          {members.map((m) => {
            const draft = draftByMember.get(m.id);
            const p = progress[m.id];
            return (
              <li key={m.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-paper-title text-[15px] font-semibold text-paper-ink">
                    {m.nickname}
                  </span>
                  <span className="flex flex-wrap items-center justify-end gap-1.5">
                    {writtenIds.has(m.id) ? (
                      <Chip>이미 씀</Chip>
                    ) : p?.state === "running" ? (
                      <Chip tone="outline">생성 중…</Chip>
                    ) : draft ? (
                      <>
                        <RuleFailBadge draft={draft} />
                        <DraftStatusBadge draft={draft} />
                      </>
                    ) : (
                      <Chip tone="outline">생성 전</Chip>
                    )}
                  </span>
                </div>
                {p?.state === "error" && (
                  <p className="mt-1 text-[13px] text-error">
                    실패: {p.message} (다시 생성하면 이어서 해요)
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
