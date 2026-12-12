import type { ReceivedComment } from "../types";
import { IS_DEMO } from "./demo/mode";
import { getMeetingMonth } from "./record";
import { recordPath } from "./record-route";
import { supabase } from "./supabase";

export const RECEIVED_COMMENT_COUNT = 3;

// 내 글에 다른 사람이 남긴 최근 댓글. 글·쓴 사람을 함께 가져와 요청 한 번으로 끝낸다.
// 읽기는 기존 RLS(로그인한 멤버 전체)를 그대로 쓴다.
export async function fetchReceivedComments(
  memberId: string,
): Promise<ReceivedComment[]> {
  if (IS_DEMO) {
    const { getDemoReceivedComments } =
      await import("../demo/received-comments");
    return getDemoReceivedComments(memberId, RECEIVED_COMMENT_COUNT);
  }
  const { data, error } = await supabase
    .from("checkin_comments")
    .select(
      "id, body, created_at, retrospective_id, member_id, checkin_members!member_id(nickname, avatar_url), checkin_retrospectives!inner(title, session, member_id)",
    )
    .eq("checkin_retrospectives.member_id", memberId)
    .neq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(RECEIVED_COMMENT_COUNT)
    .overrideTypes<ReceivedComment[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

// 목록에는 댓글의 첫 줄만 보인다. 길면 화면에서 말줄임한다
export function commentPreview(body: string): string {
  return (
    body
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line !== "") ?? ""
  );
}

export function receivedCommentPath(
  session: string,
  retrospectiveId: string,
  commentId: string,
): string {
  const month = getMeetingMonth(session);
  return month
    ? `${recordPath(month, retrospectiveId)}#comment-${commentId}`
    : "/";
}
