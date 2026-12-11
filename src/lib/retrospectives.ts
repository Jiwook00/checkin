import type { Retrospective, RetrospectiveBody } from "../types";
import { supabase } from "./supabase";

// 글 목록은 카드·달력·프로필이 쓰는 칸만 받는다. 본문 두 칸은 빼고 미리보기 칸(#277)을 받는다 (#278)
const LIST_COLUMNS =
  "id, member_id, title, source_url, source_type, content_type, parse_status, preview, session, presentation_order, avatar, created_at, updated_at, checkin_members!member_id(nickname, avatar_url)";
const BODY_COLUMNS = "id, content_html, content_markdown";

export async function fetchRetrospectiveList(): Promise<Retrospective[]> {
  const { data, error } = await supabase
    .from("checkin_retrospectives")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .overrideTypes<Retrospective[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

// 읽기 화면을 열 때 그 글의 본문만 받는다
export async function fetchRetrospectiveBody(
  id: string,
): Promise<RetrospectiveBody> {
  const { data, error } = await supabase
    .from("checkin_retrospectives")
    .select(BODY_COLUMNS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<RetrospectiveBody | null, { merge: false }>();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("글을 찾을 수 없어요.");
  return data;
}

// 글을 지우고 지운 글의 본문을 돌려받는다. 본문에서 저장소 이미지 경로를 찾아 함께 지운다
export async function deleteRetrospective(
  id: string,
): Promise<RetrospectiveBody> {
  const { data, error } = await supabase
    .from("checkin_retrospectives")
    .delete()
    .eq("id", id)
    .select(BODY_COLUMNS)
    .overrideTypes<RetrospectiveBody[], { merge: false }>();
  if (error) throw new Error(error.message);
  const [deleted] = data;
  if (!deleted) throw new Error("삭제한 글이 없어요.");
  return deleted;
}
