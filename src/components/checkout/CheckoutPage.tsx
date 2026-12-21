import { useEffect, useState } from "react";
import { pickChapters } from "../../lib/checkout-story";
import { supabase } from "../../lib/supabase";
import {
  fetchYearReview,
  fetchYearReviewPerson,
} from "../../lib/year-review-query";
import EmptyState from "../paper/EmptyState";
import CheckoutStory from "./CheckoutStory";
import {
  CHECKOUT_CHAPTERS,
  checkoutFaces,
  type CheckoutData,
} from "./checkout-chapters";

const YEAR = 2026;
const photoUrl = (path: string) =>
  supabase.storage.from("checkin-images").getPublicUrl(path).data.publicUrl;

export default function CheckoutPage({
  memberId,
  articles,
  activePoll,
}: Pick<CheckoutData, "memberId" | "articles" | "activePoll">) {
  const [review, setReview] = useState<
    Pick<CheckoutData, "person" | "group"> | null | "error"
  >();
  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;
    async function load() {
      try {
        const person = await fetchYearReviewPerson(YEAR, memberId, signal);
        const data = person?.numbers.months.length
          ? { person, group: await fetchYearReview(YEAR, signal) }
          : null;
        if (!signal.aborted) setReview(data);
      } catch {
        if (!signal.aborted) setReview("error");
      }
    }
    void load();
    return () => request.abort();
  }, [memberId]);

  if (review) {
    if (review === "error")
      return <EmptyState kind="error" title="체크아웃을 불러오지 못했어요" />;
    const data = {
      ...review,
      articles,
      activePoll,
      memberId,
      photoUrl,
      faces: checkoutFaces(review.person, articles),
      shelves: review.group?.shelves ?? [],
      questions: review.group?.questions ?? [],
    };
    return (
      <CheckoutStory
        chapters={pickChapters(CHECKOUT_CHAPTERS, data)}
        data={data}
      />
    );
  }
  return review === undefined ? (
    <EmptyState kind="loading" title="체크아웃을 불러오는 중이에요" />
  ) : (
    <EmptyState kind="empty" title="아직 체크아웃을 준비하고 있어요" />
  );
}
