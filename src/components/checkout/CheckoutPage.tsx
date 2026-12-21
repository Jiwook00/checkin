import { useEffect, useState } from "react";
import { pickChapters } from "../../lib/checkout-story";
import { supabase } from "../../lib/supabase";
import {
  fetchYearReview,
  fetchYearReviewPerson,
  fetchYearReviewRecords,
} from "../../lib/year-review-query";
import type { RecordEntry } from "../../lib/checkout-end";
import type { YearReviewData, YearReviewPerson } from "../../lib/year-review";
import { useCheckoutVote } from "./useCheckoutVote";
import EmptyState from "../paper/EmptyState";
import CheckoutStory from "./CheckoutStory";
import {
  CHECKOUT_CHAPTERS,
  checkoutFaces,
  checkoutGroup,
  type CheckoutData,
} from "./checkout-chapters";

type Review = {
  person: YearReviewPerson;
  shared: YearReviewData | null;
  records: RecordEntry[];
};

const YEAR = 2026;
const photoUrl = (path: string) =>
  supabase.storage.from("checkin-images").getPublicUrl(path).data.publicUrl;

export default function CheckoutPage({
  memberId,
  articles,
  activePoll,
}: Pick<CheckoutData, "memberId" | "articles" | "activePoll">) {
  const [review, setReview] = useState<Review | null | "error">();
  const owner = Boolean(
    review && review !== "error" && review.person.memberId === memberId,
  );
  const vote = useCheckoutVote(activePoll, owner, memberId);
  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;
    async function load() {
      try {
        const person = await fetchYearReviewPerson(YEAR, memberId, signal);
        if (!person?.numbers.months.length) {
          if (!signal.aborted) setReview(null);
          return;
        }
        const [shared, records] = await Promise.all([
          fetchYearReview(YEAR, signal),
          fetchYearReviewRecords(YEAR, signal),
        ]);
        if (!signal.aborted) setReview({ person, shared, records });
      } catch {
        if (!signal.aborted) setReview("error");
      }
    }
    void load();
    return () => request.abort();
  }, [memberId]);

  if (review === "error")
    return <EmptyState kind="error" title="체크아웃을 불러오지 못했어요" />;
  if (review === undefined || vote === undefined)
    return <EmptyState kind="loading" title="체크아웃을 불러오는 중이에요" />;
  if (review === null)
    return <EmptyState kind="empty" title="아직 체크아웃을 준비하고 있어요" />;

  const { person, shared, records } = review;
  const data: CheckoutData = {
    person,
    me: person,
    owner,
    records,
    group: checkoutGroup(person, shared, articles),
    vote,
    articles,
    activePoll,
    memberId,
    photoUrl,
    faces: checkoutFaces(person, articles),
    shelves: shared?.shelves ?? [],
    questions: shared?.questions ?? [],
  };
  const chapters = pickChapters(CHECKOUT_CHAPTERS, data);
  return (
    <CheckoutStory
      key={chapters.map(({ id }) => id).join("-")}
      chapters={chapters}
      data={data}
    />
  );
}
