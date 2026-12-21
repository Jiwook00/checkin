import { supabase } from "./supabase";
import type {
  PollDiscordEvent,
  VotePoll,
  VoteResponse,
  VoteDateSelection,
  DateInfo,
} from "../types";
import { usesHourGrid } from "../types";
import { clockTime, parseCalendarDate } from "./calendar-date";
import { assertCanWrite } from "./demo/write-guard";
import { IS_DEMO } from "./demo/mode";
import { mergeHours } from "./vote-time";

// 사진이 없는 멤버의 얼굴 바탕. 달 색과 짝인 글자색(`month-N-ink`)을 함께 쓴다
const AVATAR_COLORS = [
  "bg-month-2 text-month-2-ink",
  "bg-month-3 text-month-3-ink",
  "bg-month-6 text-month-6-ink",
  "bg-month-8 text-month-8-ink",
  "bg-month-9 text-month-9-ink",
] as const;

export function memberColorClass(memberId: string): string {
  let hash = 0;
  for (let i = 0; i < memberId.length; i++) {
    hash = (hash * 31 + memberId.charCodeAt(i)) & 0xffff;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length] ?? AVATAR_COLORS[0];
}

export async function getActivePoll(): Promise<VotePoll | null> {
  if (IS_DEMO) {
    const { DEMO_POLLS } = await import("../demo/polls");
    return DEMO_POLLS.find((poll) => poll.status === "open") ?? null;
  }
  // open poll 우선, 없으면 가장 최근 confirmed
  const { data: openPoll, error: openError } = await supabase
    .from("checkin_vote_polls")
    .select<"*", VotePoll>("*")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (openError) throw new Error(openError.message);
  if (openPoll) return openPoll;

  const { data: confirmedPoll, error: confirmedError } = await supabase
    .from("checkin_vote_polls")
    .select<"*", VotePoll>("*")
    .eq("status", "confirmed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (confirmedError) throw new Error(confirmedError.message);
  return confirmedPoll;
}

// 열린 투표가 다른 달로 넘어가도 해당 월의 마감·확정 일정을 찾는다.
export async function getInactivePollForMonth(
  year: number,
  month: number,
  signal: AbortSignal,
): Promise<VotePoll | null> {
  if (IS_DEMO) {
    const { DEMO_POLLS } = await import("../demo/polls");
    return (
      DEMO_POLLS.find(
        (poll) =>
          poll.year === year && poll.month === month && poll.status !== "open",
      ) ?? null
    );
  }
  const { data, error } = await supabase
    .from("checkin_vote_polls")
    .select<"*", VotePoll>("*")
    .eq("year", year)
    .eq("month", month)
    .in("status", ["closed", "confirmed"])
    .order("created_at", { ascending: false })
    .limit(1)
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function hasMemberVoted(
  pollId: string,
  memberId: string,
  signal: AbortSignal,
): Promise<boolean> {
  if (IS_DEMO) {
    const { DEMO_VOTE_RESPONSES } = await import("../demo/polls");
    return DEMO_VOTE_RESPONSES.some(
      (response) =>
        response.poll_id === pollId && response.member_id === memberId,
    );
  }
  const { data, error } = await supabase
    .from("checkin_vote_responses")
    .select("id")
    .eq("poll_id", pollId)
    .eq("member_id", memberId)
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data !== null;
}

// 기록 화면의 지난 모임 날짜에 쓰는, 날짜가 확정된 일정 전부
export type ConfirmedPoll = Pick<
  VotePoll,
  | "year"
  | "month"
  | "status"
  | "type"
  | "location"
  | "confirmed_date"
  | "confirmed_time"
>;

export async function getConfirmedPolls(): Promise<ConfirmedPoll[]> {
  if (IS_DEMO) {
    const { DEMO_POLLS } = await import("../demo/polls");
    return DEMO_POLLS.filter((poll) => poll.status === "confirmed");
  }
  const { data, error } = await supabase
    .from("checkin_vote_polls")
    .select(
      "year, month, status, type, location, confirmed_date, confirmed_time",
    )
    .eq("status", "confirmed")
    .overrideTypes<ConfirmedPoll[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

// 기록 화면의 "날짜를 정하는 중" 안내에 쓰는, 아직 확정되지 않은(열린·마감) 일정
export async function getPendingPolls(): Promise<
  Pick<VotePoll, "year" | "month" | "status">[]
> {
  if (IS_DEMO) {
    const { DEMO_POLLS } = await import("../demo/polls");
    return DEMO_POLLS.filter(
      (poll) => poll.status === "open" || poll.status === "closed",
    );
  }
  const { data, error } = await supabase
    .from("checkin_vote_polls")
    .select("year, month, status")
    .in("status", ["open", "closed"])
    .overrideTypes<
      Pick<VotePoll, "year" | "month" | "status">[],
      { merge: false }
    >();
  if (error) throw new Error(error.message);
  return data;
}

type StoredVoteResponse = Omit<VoteResponse, "selected_dates"> & {
  selected_dates: { date: string | number; hours: number[] }[];
};

export async function getVoteResponses(
  pollId: string,
  dates: DateInfo[],
): Promise<VoteResponse[]> {
  if (IS_DEMO) {
    const { DEMO_VOTE_RESPONSES } = await import("../demo/polls");
    return normalizeVoteResponses(
      DEMO_VOTE_RESPONSES.filter((response) => response.poll_id === pollId),
      dates,
    );
  }
  const { data, error } = await supabase
    .from("checkin_vote_responses")
    .select("*")
    .eq("poll_id", pollId)
    .overrideTypes<StoredVoteResponse[], { merge: false }>();
  if (error) throw new Error(error.message);
  return normalizeVoteResponses(data, dates);
}

function normalizeVoteResponses(
  responses: StoredVoteResponse[],
  dates: DateInfo[],
): VoteResponse[] {
  return responses.map((response) => ({
    ...response,
    selected_dates: response.selected_dates.flatMap(({ date, hours }) => {
      // 예전 응답은 '일'만 저장했다. 당시 선택 화면에서 먼저 매칭한 후보를 사용한다.
      const info = dates.find((candidate) =>
        typeof date === "number"
          ? candidate.day === date
          : candidate.date === date,
      );
      return info
        ? [
            {
              date: info.date,
              hours: hours.filter(
                (hour) => Number.isInteger(hour) && hour >= 0 && hour < 24,
              ),
            },
          ]
        : [];
    }),
  }));
}

export async function getTotalMemberCount(): Promise<number> {
  if (IS_DEMO) return (await import("../demo/members")).DEMO_MEMBERS.length;
  const { count, error } = await supabase
    .from("checkin_members")
    .select("*", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export interface MemberInfo {
  nickname: string;
  avatarUrl: string | null;
}

export async function getMemberInfo(): Promise<Record<string, MemberInfo>> {
  if (IS_DEMO) {
    const { DEMO_MEMBERS } = await import("../demo/members");
    return Object.fromEntries(
      DEMO_MEMBERS.map(({ id, nickname, avatar_url }) => [
        id,
        { nickname, avatarUrl: avatar_url },
      ]),
    );
  }
  const { data, error } = await supabase
    .from("checkin_members")
    .select("id, nickname, avatar_url")
    .overrideTypes<
      { id: string; nickname: string; avatar_url: string | null }[],
      { merge: false }
    >();
  if (error) throw new Error(error.message);
  const map: Record<string, MemberInfo> = {};
  for (const m of data) {
    map[m.id] = {
      nickname: m.nickname,
      avatarUrl: m.avatar_url ?? null,
    };
  }
  return map;
}

export interface CreatePollData {
  type: "online" | "offline";
  location: string | null;
  date_from: string;
  date_to: string;
  dates: string[] | null;
  time_weekday: string | null;
  time_start: string;
  time_end: string;
  vote_deadline: string | null;
}

export async function createPoll(
  data: CreatePollData,
): Promise<{ poll: VotePoll | null; error: string | null }> {
  const fromDate = parseCalendarDate(data.date_from);
  if (!fromDate) return { poll: null, error: "시작 날짜를 확인해주세요." };

  // 기존 투표 닫기와 새 투표 삽입은 DB 함수 한 번(한 트랜잭션)으로 보낸다.
  // 따로 보내면 삽입이 실패했을 때 기존 투표가 닫힌 채 남는다 (#170). 세션·연·월은 함수가 date_from 에서 정한다
  const { data: poll, error } = await supabase
    .rpc("checkin_create_vote_poll", {
      p_type: data.type,
      p_location: data.location,
      p_date_from: data.date_from,
      p_date_to: data.date_to,
      p_dates: data.dates,
      p_time_weekday: data.time_weekday,
      p_time_start: data.time_start,
      p_time_end: data.time_end,
      p_vote_deadline: data.vote_deadline,
    })
    .single()
    .overrideTypes<VotePoll, { merge: false }>();

  return error
    ? { poll: null, error: error.message }
    : { poll: poll ?? null, error: null };
}

export async function confirmPoll(
  pollId: string,
  confirmedDate: string,
  confirmedTime: string | null,
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("checkin_vote_polls")
    .update({
      status: "confirmed",
      confirmed_date: confirmedDate,
      confirmed_time: confirmedTime,
      updated_at: new Date().toISOString(),
    })
    .eq("id", pollId);
  return { error: error?.message ?? null };
}

/** 디스코드 서버 이벤트 상태. 동기화는 DB 트리거가 비동기로 돌려서 확정 직후에는 아직 비어 있을 수 있다 */
export async function getPollDiscordEvent(
  pollId: string,
): Promise<PollDiscordEvent | null> {
  const { data, error } = await supabase
    .from("checkin_vote_polls")
    .select("discord_event_id, discord_event_error, discord_event_synced_at")
    .eq("id", pollId)
    .maybeSingle()
    .overrideTypes<PollDiscordEvent, { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

/** 관리자 "다시 시도". 요청을 넣기만 하고 결과는 getPollDiscordEvent 로 다시 읽는다 */
export async function syncDiscordEvent(
  pollId: string,
): Promise<{ error: string | null }> {
  const { data, error } = await supabase
    .rpc("checkin_sync_discord_event", {
      p_poll_id: pollId,
    })
    .overrideTypes<boolean, { merge: false }>();
  if (error) return { error: error.message };
  return { error: data === false ? "요청을 보내지 못했어요" : null };
}

export interface UpdatePollMetaData {
  location?: string | null;
  meeting_url?: string | null;
  meeting_password?: string | null;
  vote_deadline?: string | null;
}

export async function updatePollMeta(
  pollId: string,
  data: UpdatePollMetaData,
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("checkin_vote_polls")
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq("id", pollId);
  return { error: error?.message ?? null };
}

export interface UpdatePollScheduleData {
  date_from: string;
  date_to: string;
  dates: string[] | null;
  time_weekday: string | null;
  time_start: string;
  time_end: string;
}

export async function updatePollSchedule(
  pollId: string,
  data: UpdatePollScheduleData,
): Promise<{ error: string | null }> {
  const fromDate = parseCalendarDate(data.date_from);
  if (!fromDate) return { error: "시작 날짜를 확인해주세요." };
  const year = fromDate.getUTCFullYear();
  const month = fromDate.getUTCMonth() + 1;
  const session = `${year}-${String(month).padStart(2, "0")}`;

  const { error } = await supabase
    .from("checkin_vote_polls")
    .update({
      ...data,
      year,
      month,
      session,
      updated_at: new Date().toISOString(),
    })
    .eq("id", pollId);
  return { error: error?.message ?? null };
}

/** 응답은 DB의 ON DELETE CASCADE 가 지운다. RLS 에 막힌 삭제는 에러 없이 0행이라 지운 행을 돌려받아 확인한다 */
export async function deletePoll(
  pollId: string,
): Promise<{ error: string | null }> {
  const { data, error } = await supabase
    .from("checkin_vote_polls")
    .delete()
    .eq("id", pollId)
    .select("id");
  if (error) return { error: error.message };
  return { error: data.length === 0 ? "삭제한 일정이 없어요" : null };
}

export async function upsertVoteResponse(
  pollId: string,
  memberId: string,
  selectedDates: Set<string>,
  weekendHours: Record<string, Set<number>>,
  dateInfos: DateInfo[],
  poll: VotePoll,
  cannotAttend: boolean = false,
): Promise<{ error: string | null }> {
  assertCanWrite();
  const weekdayHour = Number(
    (clockTime(poll.time_weekday) ?? "22:00").slice(0, 2),
  );

  const selected: VoteDateSelection[] = [];
  if (!cannotAttend) {
    for (const date of selectedDates) {
      const info = dateInfos.find((d) => d.date === date);
      if (!info) continue;

      if (usesHourGrid(info.isWeekend, poll.type)) {
        const hours = [...(weekendHours[date] ?? [])].sort((a, b) => a - b);
        selected.push({ date, hours });
      } else {
        selected.push({ date, hours: [weekdayHour] });
      }
    }
  }

  const { error } = await supabase.from("checkin_vote_responses").upsert(
    {
      poll_id: pollId,
      member_id: memberId,
      selected_dates: selected,
      cannot_attend: cannotAttend,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "poll_id,member_id" },
  );

  return { error: error?.message ?? null };
}

/**
 * 시간 고르기(#367): 내 응답 줄을 읽어 그 날짜의 hours만 바꿔 같은 줄을 고친다.
 * 다른 날짜 항목은 그대로 둔다. 읽기에 실패하면 덮어쓰지 않고 오류만 돌려준다
 */
export async function saveVoteHours(
  pollId: string,
  memberId: string,
  date: string,
  hours: number[],
): Promise<{ error: string | null }> {
  assertCanWrite();
  const { data, error: readError } = await supabase
    .from("checkin_vote_responses")
    .select("selected_dates")
    .eq("poll_id", pollId)
    .eq("member_id", memberId)
    .maybeSingle()
    .overrideTypes<
      { selected_dates: { date: string | number; hours: number[] }[] },
      { merge: false }
    >();
  if (readError) return { error: readError.message };

  // 예전 숫자 날짜 항목은 어느 달 날짜인지 몰라 바꾸지 않고 그대로 둔다
  const raw = data?.selected_dates ?? [];
  const current = raw.filter(
    (s): s is VoteDateSelection => typeof s.date === "string",
  );
  const legacy = raw.filter((s) => typeof s.date !== "string");
  const merged = mergeHours(current, date, hours);
  const { error } = await supabase.from("checkin_vote_responses").upsert(
    {
      poll_id: pollId,
      member_id: memberId,
      selected_dates: [...merged.selected_dates, ...legacy],
      cannot_attend: merged.cannot_attend && legacy.length === 0,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "poll_id,member_id" },
  );
  return { error: error?.message ?? null };
}
