import { getMeetingMonth } from "./record";

export interface WriteSessionOption {
  value: string;
  label: string;
}

const SESSION = /^(\d{4})-(0[1-9]|1[0-2])$/;
// 지금 쓰는 회차에서 이만큼 전 회차까지 고를 수 있다
const PAST_SESSIONS = 2;

// 지금 쓰는 회차: 지난달 회고 (다음 모임 달에 올리는 글)
export function getCurrentSession(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function shiftSession(session: string, delta: number): string {
  const [, year = "", month = ""] = SESSION.exec(session) ?? [];
  const d = new Date(Number(year), Number(month) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// 12월 회차는 한 해를 돌아보는 회고라 "YYYY년"으로 부른다
function formatPeriod(session: string): string | null {
  const match = SESSION.exec(session);
  if (!match) return null;
  const month = Number(match[2]);
  return month === 12 ? `${Number(match[1])}년` : `${month}월`;
}

export function formatSessionLabel(session: string): string {
  const period = formatPeriod(session);
  return period ? `${period} 회고` : session;
}

// 회차 선택지: 지금 회차와 그 전 두 회차, 수정 중인 글의 회차를 더해 중복 없이 최근 순.
// 형식이 다른 옛 값은 잃지 않도록 맨 끝에 둔다
export function getWriteSessionOptions(
  current: string,
  editing?: string,
): WriteSessionOption[] {
  const values = new Set<string>();
  for (let back = 0; back <= PAST_SESSIONS; back++)
    values.add(SESSION.test(current) ? shiftSession(current, -back) : current);
  if (editing) values.add(editing);
  const all = [...values];
  const valid = all
    .filter((v) => SESSION.test(v))
    .sort()
    .reverse();
  const legacy = all.filter((v) => !SESSION.test(v));
  return [...valid, ...legacy].map((value) => ({
    value,
    label: formatSessionLabel(value),
  }));
}

// 글 머리말 "12월 모임에 올리는 11월 회고". meetingMonth는 달 색을 고르는 데 쓴다
export function getWriteHeading(session: string): {
  meetingMonth: number | null;
  text: string;
} {
  const meeting = getMeetingMonth(session);
  if (!meeting)
    return { meetingMonth: null, text: formatSessionLabel(session) };
  const meetingMonth = Number(meeting.slice(5));
  return {
    meetingMonth,
    text: `${meetingMonth}월 모임에 올리는 ${formatSessionLabel(session)}`,
  };
}
