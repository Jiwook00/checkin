import { supabase } from "./supabase";
import type { SessionQuestions } from "../types";
import { IS_DEMO } from "./demo/mode";

// 승인된 공통 질문을 회고 세션별로 한 번에 가져온다. RLS도 approved만 허용하지만 의도를 코드에도 남긴다
export async function fetchSessionQuestions(): Promise<SessionQuestions> {
  if (IS_DEMO) {
    return (await import("../demo/session-questions")).DEMO_SESSION_QUESTIONS;
  }
  const { data, error } = await supabase
    .from("checkin_session_questions")
    .select("session, question")
    .eq("status", "approved")
    .overrideTypes<{ session: string; question: string }[], { merge: false }>();
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map((r) => [r.session, r.question]));
}
