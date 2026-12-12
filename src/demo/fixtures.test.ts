import { expect, it } from "vitest";
import { DEMO_MEMBER } from "../hooks/useDemoAuth";
import { DEMO_NOW } from "../lib/clock";
import {
  getAnnualReviewYear,
  getRecordMeeting,
  getRecordOpenMonth,
  getRecordToday,
  shiftRecordMonth,
} from "../lib/record";
import { DEMO_ANNOUNCEMENT } from "./announcement";
import { DEMO_MEMBERS } from "./members";
import { DEMO_POLLS, DEMO_VOTE_RESPONSES } from "./polls";
import { DEMO_SESSION_QUESTIONS } from "./session-questions";

it("D4 멤버·투표·응답·공지의 ID는 중복 없는 UUID이고 참조가 유효하다", () => {
  expect(DEMO_MEMBERS.map((member) => member.id)).toEqual(
    [1, 2, 3, 4, 5].map(
      (number) => `00000000-0000-4000-8000-00000000000${number}`,
    ),
  );
  const rows = [
    ...DEMO_MEMBERS,
    ...DEMO_POLLS,
    ...DEMO_VOTE_RESPONSES,
    DEMO_ANNOUNCEMENT,
  ];
  const ids = rows.map((row) => row.id);
  for (const id of ids) {
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  }
  expect(new Set(ids).size).toBe(ids.length);

  const members = new Map<string, (typeof DEMO_MEMBERS)[number]>(
    DEMO_MEMBERS.map((member) => [member.id, member]),
  );
  for (const response of DEMO_VOTE_RESPONSES) {
    expect(members.has(response.member_id)).toBe(true);
    expect(DEMO_POLLS.some((poll) => poll.id === response.poll_id)).toBe(true);
  }
  expect(DEMO_ANNOUNCEMENT.checkin_members?.nickname).toBe(
    members.get(DEMO_ANNOUNCEMENT.created_by)?.nickname,
  );
  expect(DEMO_ANNOUNCEMENT.checkin_members).not.toBeNull();
});

it("D4 가상 닉네임과 얼굴만 사용하고 실제 이메일·URL을 포함하지 않는다", () => {
  const nicknames = ["도토리", "새벽코더", "민트", "구름", "라떼"];
  expect(DEMO_MEMBERS.map((member) => member.nickname)).toEqual(nicknames);
  expect(DEMO_MEMBER).toMatchObject(DEMO_MEMBERS[0]);
  for (const member of DEMO_MEMBERS) {
    expect(member.avatar_url).toBeNull();
    expect(member.avatar).toBeTruthy();
  }
  expect(
    new Set(DEMO_MEMBERS.map(({ avatar }) => JSON.stringify(avatar))).size,
  ).toBe(nicknames.length);
  const serialized = JSON.stringify([
    DEMO_MEMBER,
    DEMO_MEMBERS,
    DEMO_POLLS,
    DEMO_VOTE_RESPONSES,
    DEMO_ANNOUNCEMENT,
    DEMO_SESSION_QUESTIONS,
  ]);
  expect(serialized.match(/[^\s"@]+@[a-z0-9.-]+/gi)).toEqual([
    "demo@checkin.invalid",
  ]);
  expect(serialized.replace("demo@checkin.invalid", "")).not.toMatch(
    /:\/\/|\b[a-z\d-]+\.[a-z]{2,}\b/i,
  );
  for (const poll of DEMO_POLLS) {
    expect(poll.location).toBeNull();
    expect(poll.meeting_password).toBeNull();
  }
});

it("D4 실명 없는 공지와 질문 문구만 허용한다", () => {
  // 자연어 속 실명은 형식으로 찾을 수 없으므로, 문구를 바꾸면 검토 후 스냅샷도 갱신한다.
  expect({
    announcement: DEMO_ANNOUNCEMENT.content,
    questions: DEMO_SESSION_QUESTIONS,
  }).toMatchInlineSnapshot(`
    {
      "announcement": "2월 모임 날짜를 정하고 있어요. 일정 탭에서 가능한 시간을 골라 주세요. 이번 연간 회고에서 이어서 나누고 싶은 이야기가 있다면 함께 적어 와도 좋아요.",
      "questions": {
        "2026-01": "올해 처음으로 시간을 내서 해 보고 싶은 일은 무엇인가요?",
        "2026-02": "작업 흐름에서 반복을 한 가지 덜어 낸다면 무엇인가요?",
        "2026-03": "처음에는 돌아가는 길 같았는데 해 보길 잘한 일은 무엇인가요?",
        "2026-04": "이번 달에 처음으로 도움을 청한 일은 무엇인가요?",
        "2026-05": "이번 달에 기록해 두길 잘했다고 느낀 순간은 언제였나요?",
        "2026-06": "한 달 전에 막혔던 일에 지금 다시 접근한다면 어디서 시작할 건가요?",
        "2026-07": "일을 잠시 멈췄다가 돌아왔을 때 새로 보인 것은 무엇인가요?",
        "2026-08": "작게 시작해서 예상보다 오래 이어 간 일이 있었나요?",
        "2026-09": "누군가의 질문 덕분에 생각을 바꾼 순간이 있었나요?",
        "2026-10": "마무리한 일 중 한 번 더 손보고 싶은 부분은 어디인가요?",
        "2026-11": "요즘 일이 잘 풀리는 날에는 어떤 공통점이 있나요?",
        "2026-12": "올해 초의 나에게 보여 주고 싶은 작은 변화 하나는 무엇인가요?",
        "2027-01": "새해에 지키고 싶은 일의 리듬이 있나요?",
      },
    }
  `);
});

it("D4 12번의 지난 모임 중 2027-01 연간 회고를 먼저 열고 2월 투표를 보여 줄 수 있다", () => {
  const pastMeetings = Array.from({ length: 12 }, (_, index) =>
    shiftRecordMonth("2026-02", index),
  );
  const confirmed = DEMO_POLLS.filter((poll) => poll.status === "confirmed");
  expect(confirmed.map((poll) => poll.session)).toEqual(pastMeetings);
  for (const month of pastMeetings) {
    const meeting = getRecordMeeting(month, DEMO_POLLS);
    expect(meeting.source).toBe("poll");
    expect(meeting.date && meeting.date < getRecordToday(DEMO_NOW)).toBe(true);
    expect(DEMO_SESSION_QUESTIONS[shiftRecordMonth(month, -1)]).toBeTruthy();
  }
  expect(pastMeetings.filter((month) => getAnnualReviewYear(month))).toEqual([
    "2027-01",
  ]);
  expect(getRecordOpenMonth(DEMO_NOW, DEMO_POLLS)).toBe("2027-01");

  const open = DEMO_POLLS.filter((poll) => poll.status === "open");
  expect(open).toMatchObject([{ session: "2027-02", confirmed_date: null }]);
  const members = new Set(DEMO_VOTE_RESPONSES.map((r) => r.member_id));
  expect(members.size).toBeGreaterThanOrEqual(4);
  expect(members.size).toBe(DEMO_VOTE_RESPONSES.length);
  for (const response of DEMO_VOTE_RESPONSES) {
    expect(response.poll_id).toBe(open[0]?.id);
    for (const selection of response.selected_dates) {
      expect(open[0]?.dates).toContain(selection.date);
    }
  }
});
