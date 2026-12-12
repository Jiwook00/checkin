import type { VoteDateSelection, VotePoll, VoteResponse } from "../types";
import { DEMO_MEMBERS } from "./members";

const ONLINE_POLL = {
  type: "online",
  location: null,
  time_weekday: "21:00",
  time_start: "14:00",
  time_end: "21:00",
  meeting_url: null,
  meeting_password: null,
  discord_event_id: null,
  discord_event_error: null,
  discord_event_synced_at: null,
} as const;

const CONFIRMED_DATES = [
  "2026-02-14",
  "2026-03-14",
  "2026-04-11",
  "2026-05-09",
  "2026-06-13",
  "2026-07-11",
  "2026-08-08",
  "2026-09-12",
  "2026-10-10",
  "2026-11-14",
  "2026-12-12",
  "2027-01-16",
];

const confirmedPolls = CONFIRMED_DATES.map((date): VotePoll => {
  const session = date.slice(0, 7);
  const timestamp = `${session}-01T09:00:00+09:00`;
  return {
    ...ONLINE_POLL,
    id: `10000000-0000-4000-8000-000000${session.replace("-", "")}`,
    date_from: date,
    date_to: date,
    dates: [date],
    vote_deadline: null,
    session,
    year: Number(session.slice(0, 4)),
    month: Number(session.slice(5)),
    status: "confirmed",
    confirmed_date: date,
    confirmed_time: "14:00",
    created_at: timestamp,
    updated_at: timestamp,
  };
});

const openPoll: VotePoll = {
  ...ONLINE_POLL,
  id: "10000000-0000-4000-8000-000000202702",
  date_from: "2027-02-18",
  date_to: "2027-02-21",
  dates: ["2027-02-18", "2027-02-19", "2027-02-20", "2027-02-21"],
  vote_deadline: "2027-02-07",
  session: "2027-02",
  year: 2027,
  month: 2,
  status: "open",
  confirmed_date: null,
  confirmed_time: null,
  created_at: "2027-01-17T09:00:00+09:00",
  updated_at: "2027-01-17T09:00:00+09:00",
};

export const DEMO_POLLS = [...confirmedPolls, openPoll];

// 도토리(둘러보기 사용자)는 아직 투표하지 않았다.
const selections: {
  member: (typeof DEMO_MEMBERS)[number];
  dates: VoteDateSelection[];
}[] = [
  {
    member: DEMO_MEMBERS[1],
    dates: [
      { date: "2027-02-18", hours: [21] },
      { date: "2027-02-20", hours: [14, 15, 16] },
    ],
  },
  {
    member: DEMO_MEMBERS[2],
    dates: [
      { date: "2027-02-19", hours: [21] },
      { date: "2027-02-20", hours: [15, 16] },
      { date: "2027-02-21", hours: [14, 15] },
    ],
  },
  {
    member: DEMO_MEMBERS[3],
    dates: [
      { date: "2027-02-18", hours: [21] },
      { date: "2027-02-20", hours: [15] },
      { date: "2027-02-21", hours: [16, 17] },
    ],
  },
  { member: DEMO_MEMBERS[4], dates: [] },
];

export const DEMO_VOTE_RESPONSES = selections.map(
  ({ member, dates }): VoteResponse => ({
    id: `20000000${member.id.slice(8)}`,
    poll_id: openPoll.id,
    member_id: member.id,
    selected_dates: dates,
    cannot_attend: dates.length === 0,
    created_at: "2027-01-19T20:00:00+09:00",
    updated_at: "2027-01-19T20:00:00+09:00",
  }),
);
