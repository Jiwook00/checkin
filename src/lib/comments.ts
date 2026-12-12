import { supabase } from "./supabase";
import type { Comment } from "../types";
import { assertCanWrite } from "./demo/write-guard";
import { IS_DEMO } from "./demo/mode";

export async function fetchComments(
  retrospectiveId: string,
): Promise<Comment[]> {
  if (IS_DEMO) {
    const { DEMO_COMMENTS } = await import("../demo/comments");
    return DEMO_COMMENTS.filter(
      (row) => row.retrospective_id === retrospectiveId,
    );
  }
  const { data, error } = await supabase
    .from("checkin_comments")
    .select("*, checkin_members!member_id(nickname, avatar_url)")
    .eq("retrospective_id", retrospectiveId)
    .order("created_at", { ascending: true })
    .overrideTypes<Comment[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

export async function addComment(
  retrospectiveId: string,
  memberId: string,
  body: string,
): Promise<void> {
  assertCanWrite();
  const { error } = await supabase.from("checkin_comments").insert({
    retrospective_id: retrospectiveId,
    member_id: memberId,
    body,
  });
  if (error) throw new Error(error.message);
}

export async function deleteComment(id: string): Promise<void> {
  assertCanWrite();
  const { error } = await supabase
    .from("checkin_comments")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
}
