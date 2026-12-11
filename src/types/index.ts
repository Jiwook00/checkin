export type AvatarColor =
  | "yellow"
  | "orange"
  | "green"
  | "blue"
  | "purple"
  | "red"
  | "gray"
  | "navy"
  | "pink"
  | "teal"
  | "coffee"
  | "lime"
  | "cream";

export type AvatarShape =
  | "round"
  | "blob1"
  | "blob2"
  | "blob3"
  | "square"
  | "drop"
  | "bean"
  | "cloud";

export type AvatarEyes =
  | "dots"
  | "happy"
  | "wink"
  | "sad"
  | "crying"
  | "angry"
  | "sparkle"
  | "cross"
  | "heart"
  | "round"
  | "closed"
  | "stripe"
  | "bigdot"
  | "slash"
  | "swirl"
  | "arch";

export type AvatarNose = "none" | "dot" | "dots" | "circle" | "hook";

export type AvatarMouth =
  | "smile"
  | "grin"
  | "flat"
  | "frown"
  | "wavy"
  | "teeth"
  | "open"
  | "fang"
  | "squiggle"
  | "bigteeth"
  | "onetooth"
  | "spiky"
  | "egg"
  | "swoosh"
  | "arc"
  | "ring"
  | "ahh"
  | "laugh"
  | "pout"
  | "curl";

export type AvatarBrows =
  | "none"
  | "flat"
  | "up"
  | "angry"
  | "worried"
  | "thick"
  | "dot";

export type AvatarCheeks = "none" | "blush" | "lines" | "freckles" | "ring";

export type AvatarExtra =
  | "none"
  | "sprout"
  | "tuft"
  | "flower"
  | "beanie"
  | "glasses"
  | "bandage"
  | "sweat"
  | "vein"
  | "sparkle"
  | "zzz"
  | "heart";

export interface AvatarConfig {
  color: AvatarColor;
  shape: AvatarShape;
  eyes: AvatarEyes;
  nose: AvatarNose;
  mouth: AvatarMouth;
  // 나중에 늘린 축. 예전에 저장한 얼굴에는 없고 "none"으로 본다
  brows?: AvatarBrows;
  cheeks?: AvatarCheeks;
  extra?: AvatarExtra;
}

export type ParseStatus = "ok" | "degraded" | "failed";

// 글 목록 한 줄. 본문은 빼고 카드 미리보기(preview)만 받는다 (#278)
export interface Retrospective {
  id: string;
  member_id: string;
  title: string;
  source_url: string | null;
  source_type: "notion" | "tistory" | "other";
  content_type: "url" | "written";
  // URL 글의 파싱 결과. 직접 쓴 글은 null
  parse_status: ParseStatus | null;
  // 본문 앞부분 글자(300자). DB가 content_markdown에서 만든다 (#277)
  preview: string | null;
  session: string;
  presentation_order: number | null;
  avatar: AvatarConfig | null;
  created_at: string;
  updated_at: string;
  checkin_members: { nickname: string; avatar_url: string | null } | null;
}

// 글 본문. 읽기 화면을 열 때 id로 따로 받는다 (#278)
export interface RetrospectiveBody {
  id: string;
  content_html: string | null;
  content_markdown: string;
}

export interface Comment {
  id: string;
  retrospective_id: string;
  member_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  checkin_members: { nickname: string; avatar_url: string | null } | null;
}

// 프로필 "받은 댓글" 한 줄 (내 글에 다른 사람이 단 댓글)
export interface ReceivedComment {
  id: string;
  body: string;
  created_at: string;
  retrospective_id: string;
  member_id: string;
  checkin_members: { nickname: string; avatar_url: string | null } | null;
  checkin_retrospectives: { title: string; session: string; member_id: string };
}

export type ReactionTargetType = "retrospective" | "comment";

export interface Reaction {
  id: string;
  target_type: ReactionTargetType;
  target_id: string;
  member_id: string;
  emoji: string;
  created_at: string;
  checkin_members: { nickname: string } | null;
}

// 반응 칩 하나로 묶인 집계 결과 (렌더 타임에 계산)
export interface ReactionGroup {
  emoji: string;
  count: number;
  mine: boolean; // 현재 유저가 이 이모지를 눌렀는지
  memberNames: string[]; // 호버 툴팁용
}

// 반응 기본 이모지 (원탭). 프리뷰 B 채택.
export const DEFAULT_REACTION_EMOJIS = ["👍", "👏🏻", "🥹", "😂", "😄"] as const;

// 글별 참여 신호 집계 (checkin_retrospective_engagement 뷰)
export interface RetrospectiveEngagement {
  retrospective_id: string;
  comment_count: number;
  reaction_count: number;
  reaction_emojis: string[]; // 많이 눌린 순 최대 3개
}

// 회고 세션("2026-09") → 승인된 공통 질문. checkin_session_questions의 approved만 들어온다
export type SessionQuestions = Record<string, string>;

// 관리자 리마인더 초안 (checkin_reminder_drafts, #79). 생성은 Edge Function, 관리자는 읽기와 검토 컬럼 수정만 한다
export type ReminderDraftStatus = "draft" | "approved" | "edited" | "rejected";

export interface ReminderMaterial {
  kind: "goal" | "moment";
  evidence: string;
  text: string;
}

export interface ReminderRuleScore {
  value: number;
  reason?: string;
}

// 생성 단계가 쓴 네 구간. callbackItem은 고른 재료 번호(1부터)이고 0이면 콜백 없이 쓴 메일
export interface ReminderGenerated {
  opening: string;
  callbackItem: number;
  callback: string;
  commonQuestion: string;
  closing: string;
}

export interface ReminderDraft {
  id: string;
  session: string;
  member_id: string;
  input: {
    name: string;
    month: string;
    commonQuestion: string;
    // 코드가 붙이는 공지 구간: 글쓰기 CTA 줄과 일정 줄 (일정 줄은 비어 있을 수 있다)
    notice: { writeLine: string; scheduleLine: string };
    // 근거 검증을 통과해 생성에 넘긴 재료와 탈락 수
    materials: ReminderMaterial[];
    dropped: number;
    source: { state: "none" | "failed" | "ambiguous" | "normal" };
  };
  output: { result?: ReminderGenerated } | null;
  mail: string | null;
  model: string;
  prompt_sha256: string;
  tokens_in: number;
  tokens_out: number;
  latency_ms: number;
  rule_scores: Record<string, ReminderRuleScore>;
  status: ReminderDraftStatus;
  edited_mail: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  // 메일을 보냈다고 표시한 시각과 방법. 승인·수정 승인된 초안만 표시할 수 있다
  sent_at: string | null;
  sent_via: "manual" | "api" | null;
  created_at: string;
}

export interface WriteArticleForm {
  title: string;
  session: string;
  content: object;
}

export interface AddArticleForm {
  title: string;
  source_url: string;
  session: string;
}

export interface AddArticleResult {
  articleId: string;
  // 파싱이 실패해 링크만 저장된 경우 서버가 알려준 원인 코드
  parseError: string | null;
  imageSaveFailed?: boolean;
}

export const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"] as const;

export interface DateInfo {
  date: string; // YYYY-MM-DD
  month: number;
  day: number;
  dayName: string;
  isWeekend: boolean;
}

// 복수 시간대(시간 그리드)로 선택하는 날인지 판정.
// - 오프라인: 모든 날 (시간 범위 기반)
// - 온라인: 주말만 (평일은 고정 시간)
export function usesHourGrid(
  isWeekend: boolean,
  pollType: "online" | "offline",
): boolean {
  return pollType === "offline" || isWeekend;
}

export interface VotePoll {
  id: string;
  type: "online" | "offline";
  location: string | null;
  date_from: string; // "2026-03-01" (dates 사용 시 목록의 최소값)
  date_to: string; // "2026-03-10" (dates 사용 시 목록의 최대값)
  dates: string[] | null; // 특정 날짜 목록 ["2026-03-07", ...]. null 이면 date_from~date_to 범위 사용

  time_weekday: string | null; // "22:00" (온라인 전용)
  time_start: string; // "10:00"
  time_end: string; // "22:00" or "18:00"
  vote_deadline: string | null; // "2026-11-05" — 투표 받는 마지막 날. 안내·디스코드 공지용, 투표를 막지 않는다
  session: string;
  year: number;
  month: number;
  status: "open" | "closed" | "confirmed";
  confirmed_date: string | null; // "2026-03-07"
  confirmed_time: string | null; // "22:00" — 확정 시각
  meeting_url: string | null;
  meeting_password: string | null;
  // 디스코드 서버 이벤트 (#103). discord-notify 만 쓴다. 앱에서는 읽기만 한다 (가드 트리거)
  discord_event_id: string | null;
  discord_event_error: string | null; // 마지막 동기화 실패 코드. 성공하면 null
  discord_event_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PollDiscordEvent = Pick<
  VotePoll,
  "discord_event_id" | "discord_event_error" | "discord_event_synced_at"
>;

export interface VoteDateSelection {
  date: string; // YYYY-MM-DD
  hours: number[];
}

export interface Announcement {
  id: string;
  content: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
  checkin_members: { nickname: string } | null;
}

export interface VoteResponse {
  id: string;
  poll_id: string;
  member_id: string;
  selected_dates: VoteDateSelection[];
  cannot_attend: boolean;
  created_at: string;
  updated_at: string;
}

export interface TallyVoter {
  memberId: string;
  name: string;
  avatarUrl: string | null;
}

export interface TallyItem extends DateInfo {
  count: number;
  time: string;
  voters: TallyVoter[];
}

export interface PollFormData {
  dateFrom: string;
  dateTo: string;
  dates: string[] | null; // 특정 날짜 모드일 때 목록, 범위 모드일 때 null
  timeWeekday: string | null;
  timeStart: string;
  timeEnd: string;
  location: string | null;
  voteDeadline: string | null;
}
