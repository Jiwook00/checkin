import { useEffect, useState } from "react";
import VoteTimePicker from "../components/vote/VoteTimePicker";
import EmptyState from "../components/paper/EmptyState";
import { supabase } from "../lib/supabase";
import {
  getActivePoll,
  getMemberInfo,
  getVoteResponses,
  saveVoteHours,
  type MemberInfo,
} from "../lib/vote";
import { buildVoteDates } from "../lib/vote-dates";
import { TIME_PICK_DATE } from "../lib/vote-time";
import type { VotePoll, VoteResponse } from "../types";

// 시간 고르기 부품(#367)의 개발용 미리보기. 체크아웃 마지막 장(#332)이 같은 부품을 같은 방식으로 넣는다.
// 먼저 `/`에서 로그인해 두면 그 세션으로 열린 투표를 읽는다. 운영 빌드에는 마운트되지 않는다 (ADR 0016)
const datesOf = (poll: VotePoll) =>
  buildVoteDates(poll.date_from, poll.date_to, poll.dates);

export default function VoteTimePreview() {
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | {
        kind: "ready";
        memberId: string;
        poll: VotePoll;
        responses: VoteResponse[];
        members: Record<string, MemberInfo>;
      }
  >({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    const show = (next: typeof state) => {
      if (!cancelled) setState(next);
    };
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const memberId = data.session?.user.id;
      if (!memberId)
        return show({ kind: "error", message: "먼저 /에서 로그인해 주세요" });
      const poll = await getActivePoll();
      if (!poll) return show({ kind: "error", message: "열린 투표가 없어요" });
      const [responses, members] = await Promise.all([
        getVoteResponses(poll.id, datesOf(poll)),
        getMemberInfo(),
      ]);
      show({ kind: "ready", memberId, poll, responses, members });
    })().catch(() => show({ kind: "error", message: "불러오지 못했어요" }));
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === "loading")
    return <EmptyState kind="loading" title="불러오는 중이에요" />;
  if (state.kind === "error")
    return <EmptyState kind="error" title={state.message} />;

  const { memberId, poll, responses, members } = state;
  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <VoteTimePicker
        key={poll.id}
        poll={poll}
        date={TIME_PICK_DATE}
        memberId={memberId}
        memberIds={Object.keys(members)}
        members={members}
        responses={responses}
        onSend={async (hours) => {
          const { error } = await saveVoteHours(
            poll.id,
            memberId,
            TIME_PICK_DATE,
            hours,
          );
          if (error) return { error };
          setState({
            ...state,
            responses: await getVoteResponses(poll.id, datesOf(poll)),
          });
          return { error: null };
        }}
      />
    </div>
  );
}
