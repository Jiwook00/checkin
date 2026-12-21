import { useEffect, useMemo, useState } from "react";
import type { JanuaryVote } from "../../lib/checkout-end";
import { buildVoteDates } from "../../lib/vote-dates";
import { TIME_PICK_DATE } from "../../lib/vote-time";
import { getMemberInfo, getVoteResponses, saveVoteHours } from "../../lib/vote";
import type { VotePoll } from "../../types";

type Candidate = VotePoll | null | "error" | undefined;

export function useCheckoutVote(
  activePoll: Candidate,
  owner: boolean,
  memberId: string,
): JanuaryVote | null | undefined {
  const poll =
    owner &&
    activePoll &&
    activePoll !== "error" &&
    activePoll.status === "open" &&
    activePoll.type === "offline"
      ? activePoll
      : null;
  const dates = useMemo(
    () =>
      poll ? buildVoteDates(poll.date_from, poll.date_to, poll.dates) : [],
    [poll],
  );
  const eligible = dates.some(({ date }) => date === TIME_PICK_DATE);
  const [loaded, setLoaded] = useState<{
    poll: VotePoll;
    vote: Pick<JanuaryVote, "members" | "responses"> | null;
  }>();

  useEffect(() => {
    if (!poll || !eligible) return;
    let cancelled = false;
    void Promise.all([getMemberInfo(), getVoteResponses(poll.id, dates)]).then(
      ([members, responses]) => {
        if (!cancelled) setLoaded({ poll, vote: { members, responses } });
      },
      () => {
        if (!cancelled) setLoaded({ poll, vote: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [poll, dates, eligible]);

  if (owner && activePoll === undefined) return undefined;
  if (!poll || !eligible) return null;
  if (loaded?.poll !== poll) return undefined;
  if (!loaded.vote) return null;

  return {
    ...loaded.vote,
    poll,
    date: TIME_PICK_DATE,
    memberId,
    memberIds: Object.keys(loaded.vote.members),
    onSend: async (hours) => {
      try {
        const { error } = await saveVoteHours(
          poll.id,
          memberId,
          TIME_PICK_DATE,
          hours,
        );
        if (error) return { error };
        const responses = await getVoteResponses(poll.id, dates);
        setLoaded((current) =>
          current?.poll === poll && current.vote
            ? { poll, vote: { ...current.vote, responses } }
            : current,
        );
        return { error: null };
      } catch {
        return { error: "시간을 불러오지 못했어요" };
      }
    },
  };
}
