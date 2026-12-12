import type { Announcement } from "../types";
import { DEMO_MEMBERS } from "./members";

const author = DEMO_MEMBERS[3];

export const DEMO_ANNOUNCEMENT: Announcement = {
  id: "30000000-0000-4000-8000-000000000001",
  content:
    "2월 모임 날짜를 정하고 있어요. 일정 탭에서 가능한 시간을 골라 주세요. 이번 연간 회고에서 이어서 나누고 싶은 이야기가 있다면 함께 적어 와도 좋아요.",
  is_active: true,
  created_by: author.id,
  created_at: "2027-01-17T09:00:00+09:00",
  checkin_members: { nickname: author.nickname },
};
