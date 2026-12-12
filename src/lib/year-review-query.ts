import { IS_DEMO } from "./demo/mode";
import { supabase } from "./supabase";
import type { YearReviewData } from "./year-review";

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
