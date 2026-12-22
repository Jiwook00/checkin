import { IS_DEMO } from "./demo/mode";
import { supabase } from "./supabase";
import type { YearReviewData, YearReviewPerson } from "./year-review";

/** 사람별 표의 한 줄에서 멤버 고르기·나의 기록 장이 쓰는 칸 */
export type YearReviewRow = {
  memberId: string;
  who: string;
  record: NonNullable<YearReviewPerson["record"]>;
};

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

export async function fetchYearReviewRows(
  year: number,
  signal: AbortSignal,
): Promise<YearReviewRow[]> {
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
  return data.map(({ member_id, who, record }) => ({
    memberId: member_id,
    who,
    record: record ?? [],
  }));
}

/** 다른 멤버의 사진을 미리 받을 때 표지 경로와 서랍을 찾을 이름만 읽는다. */
export async function fetchOtherYearReviewCovers(
  year: number,
  viewerId: string,
  signal: AbortSignal,
) {
  if (IS_DEMO) return [];
  const { data, error } = await supabase
    .from("checkin_year_review_people")
    .select("who:data->>who,cover:data->cover")
    .eq("year", year)
    .neq("member_id", viewerId)
    .order("member_id")
    .abortSignal(signal)
    .overrideTypes<
      Pick<YearReviewPerson, "who" | "cover">[],
      { merge: false }
    >();
  if (error) throw error;
  return data;
}
