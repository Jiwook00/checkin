import { IS_DEMO } from "./demo/mode";
import { supabase } from "./supabase";
import type { YearReviewData, YearReviewPerson } from "./year-review";

export async function fetchYearReview(year: number, signal: AbortSignal) {
  if (IS_DEMO) return null;
  const { data, error } = await supabase
    .from("checkin_year_reviews")
    .select<"data", { data: YearReviewData }>("data")
    .eq("year", year)
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw error;
  return data?.data ?? null;
}

export async function fetchYearReviewPerson(
  year: number,
  memberId: string,
  signal: AbortSignal,
) {
  if (IS_DEMO) return null;
  const { data, error } = await supabase
    .from("checkin_year_review_people")
    .select<"data", { data: YearReviewPerson }>("data")
    .eq("year", year)
    .eq("member_id", memberId)
    .abortSignal(signal)
    .maybeSingle();
  // 출시 전에는 사람별 테이블이 아직 운영에 없을 수 있다.
  if (error?.code === "PGRST205" || error?.code === "42P01") return null;
  if (error) throw error;
  return data?.data ?? null;
}

export async function fetchYearReviewRecords(
  year: number,
  signal: AbortSignal,
) {
  if (IS_DEMO) return [];
  const { data, error } = await supabase
    .from("checkin_year_review_people")
    .select("member_id,who:data->>who,record:data->record")
    .eq("year", year)
    .order("member_id")
    .abortSignal(signal)
    .overrideTypes<
      {
        member_id: string;
        who: string;
        record: YearReviewPerson["record"];
      }[],
      { merge: false }
    >();
  if (error) throw error;
  return data.flatMap(({ member_id, who, record }) =>
    (record ?? []).map(({ name, reason }) => ({
      memberId: member_id,
      who,
      name,
      reason,
    })),
  );
}
