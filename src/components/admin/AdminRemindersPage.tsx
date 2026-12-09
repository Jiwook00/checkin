import { useEffect, useMemo, useReducer, useState } from "react";
import {
  fetchLatestDrafts,
  fetchMembers,
  generateDraft,
  reviewDraft,
  setDraftSent,
  type AdminMember,
  type ReviewInput,
} from "../../lib/reminder-drafts";
import { latestFaceByMember } from "../../lib/reminder-faces";
import type {
  ReminderDraft,
  Retrospective,
  SessionQuestions,
} from "../../types";
import EmptyState from "../paper/EmptyState";
import PageHeader from "../paper/PageHeader";
import PaperField from "../paper/PaperField";
import PaperNotice from "../paper/PaperNotice";
import { paperButtonClass } from "../paper/paper-button";
import GenerateStep, { type GenerateProgress } from "./GenerateStep";
import QuestionStep from "./QuestionStep";
import ReviewStep from "./ReviewStep";

const TABS = ["① 공통 질문", "② 초안 생성", "③ 검토"];
// 멤버를 동시에 몇 명씩 부를지. 호출당 5~10초라 2명이면 8명도 30초 안쪽이다
const CONCURRENCY = 2;

interface State {
  // 멤버별 가장 최근 초안
  drafts: ReminderDraft[];
  progress: Record<string, GenerateProgress>;
}

type Action =
  | { type: "loaded"; drafts: ReminderDraft[] }
  | { type: "start"; memberId: string }
  | { type: "done"; memberId: string; draft?: ReminderDraft }
  | { type: "failed"; memberId: string; message: string }
  | { type: "reviewed"; id: string; patch: Partial<ReminderDraft> };

// 하나의 액션이 초안 목록과 진행 상태를 함께 바꾸므로 reducer로 묶는다
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "loaded":
      return { drafts: action.drafts, progress: {} };
    case "start":
      return {
        ...state,
        progress: {
          ...state.progress,
          [action.memberId]: { state: "running" },
        },
      };
    case "done":
      return {
        drafts: action.draft
          ? [
              action.draft,
              ...state.drafts.filter((d) => d.member_id !== action.memberId),
            ]
          : state.drafts,
        progress: { ...state.progress, [action.memberId]: { state: "done" } },
      };
    case "failed":
      return {
        ...state,
        progress: {
          ...state.progress,
          [action.memberId]: { state: "error", message: action.message },
        },
      };
    case "reviewed":
      return {
        ...state,
        drafts: state.drafts.map((d) =>
          d.id === action.id ? { ...d, ...action.patch } : d,
        ),
      };
  }
}

function shiftSession(session: string, delta: number): string {
  const [y = NaN, m = NaN] = session.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

interface AdminRemindersPageProps {
  memberId: string;
  // App이 이미 가진 전역 데이터는 props로 받는다 (중복 fetch 금지)
  articles: Retrospective[];
  sessionQuestions: SessionQuestions;
  defaultSession: string;
  onQuestionApproved: (session: string, question: string) => void;
}

// /admin/reminders — ① 공통 질문 → ② 초안 생성 → ③ 검토. 접근 가드는 App의 라우트와 서버(RLS · Edge Function)가 각각 건다
export default function AdminRemindersPage({
  memberId,
  articles,
  sessionQuestions,
  defaultSession,
  onQuestionApproved,
}: AdminRemindersPageProps) {
  const [session, setSession] = useState(defaultSession);
  const [tab, setTab] = useState(0);
  const [members, setMembers] = useState<AdminMember[] | null | "error">(null);
  const [draftLoad, setDraftLoad] = useState<{
    session: string;
    failed: boolean;
  } | null>(null);
  const [state, dispatch] = useReducer(reducer, { drafts: [], progress: {} });

  useEffect(() => {
    void fetchMembers().then(setMembers, () => setMembers("error"));
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchLatestDrafts(session).then(
      (drafts) => {
        if (cancelled) return;
        dispatch({ type: "loaded", drafts });
        setDraftLoad({ session, failed: false });
      },
      () => {
        if (!cancelled) setDraftLoad({ session, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [session]);

  // 파생값은 state로 두지 않고 렌더 때 계산한다
  const draftsForSession = draftLoad?.session === session ? draftLoad : null;
  const draftsFailed = draftsForSession?.failed === true;
  const loadedMembers =
    draftsForSession?.failed === false && Array.isArray(members)
      ? members
      : null;
  const writtenIds = useMemo(
    () =>
      new Set(
        articles.filter((a) => a.session === session).map((a) => a.member_id),
      ),
    [articles, session],
  );
  const faces = useMemo(() => latestFaceByMember(articles), [articles]);
  const draftByMember = useMemo(
    () => new Map(state.drafts.map((d) => [d.member_id, d])),
    [state.drafts],
  );
  const busy = Object.values(state.progress).some((p) => p.state === "running");
  const sessions = [
    shiftSession(defaultSession, 1),
    defaultSession,
    shiftSession(defaultSession, -1),
  ];

  const generate = async (ids: string[]) => {
    const queue = [...ids];
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        dispatch({ type: "start", memberId: id });
        const res = await generateDraft(session, id);
        if (!res.ok) {
          dispatch({ type: "failed", memberId: id, message: res.message });
        } else {
          dispatch({
            type: "done",
            memberId: id,
            draft: res.data.kind === "draft" ? res.data.draft : undefined,
          });
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker),
    );
  };

  const handleReview = async (
    draft: ReminderDraft,
    review: ReviewInput,
  ): Promise<string | null> => {
    const res = await reviewDraft(draft.id, review);
    if (!res.ok) return res.message;
    dispatch({ type: "reviewed", id: draft.id, patch: res.data });
    return null;
  };

  const handleSend = async (
    draft: ReminderDraft,
    sent: boolean,
  ): Promise<string | null> => {
    const res = await setDraftSent(draft.id, sent);
    if (!res.ok) return res.message;
    dispatch({ type: "reviewed", id: draft.id, patch: res.data });
    return null;
  };

  return (
    <section>
      <PageHeader
        title="리마인더"
        actions={
          <div className="w-36">
            <PaperField
              as="select"
              label="회고 회차"
              value={session}
              disabled={busy}
              onChange={(e) => setSession(e.target.value)}
            >
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </PaperField>
          </div>
        }
      />

      <nav aria-label="리마인더 단계" className="mb-5">
        <ol className="flex gap-2">
          {TABS.map((label, i) => (
            <li key={label} className="min-w-0 flex-1 md:flex-none">
              <button
                type="button"
                aria-current={tab === i ? "step" : undefined}
                onClick={() => setTab(i)}
                className={`${paperButtonClass(tab === i ? "ink" : "line", "sm")} w-full md:px-5`}
              >
                {label}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {tab === 0 && (
        <QuestionStep
          session={session}
          memberId={memberId}
          sessionQuestions={sessionQuestions}
          onApproved={onQuestionApproved}
        />
      )}

      {(members === "error" || draftsFailed) && (
        <div className="mb-4 space-y-3">
          {members === "error" && (
            <PaperNotice
              tone="error"
              title="리마인더 멤버를 불러오지 못했어요."
            />
          )}
          {draftsFailed && (
            <PaperNotice
              tone="error"
              title="리마인더 초안을 불러오지 못했어요."
            />
          )}
        </div>
      )}
      {tab !== 0 && !loadedMembers && members !== "error" && !draftsFailed && (
        <EmptyState kind="loading" title="불러오는 중..." />
      )}

      {tab === 1 && loadedMembers && (
        <GenerateStep
          session={session}
          hasQuestion={Boolean(sessionQuestions[session])}
          members={loadedMembers}
          writtenIds={writtenIds}
          draftByMember={draftByMember}
          progress={state.progress}
          busy={busy}
          onGenerate={(ids) => void generate(ids)}
        />
      )}

      {tab === 2 && loadedMembers && (
        <ReviewStep
          members={loadedMembers}
          writtenIds={writtenIds}
          draftByMember={draftByMember}
          progress={state.progress}
          faces={faces}
          onGenerate={(ids) => void generate(ids)}
          onReview={handleReview}
          onSend={handleSend}
        />
      )}
    </section>
  );
}
