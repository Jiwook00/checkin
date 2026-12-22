import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { pickChapters } from "../../lib/checkout-story";
import { supabase } from "../../lib/supabase";
import {
  fetchOtherYearReviewCovers,
  fetchYearReview,
  fetchYearReviewPerson,
  fetchYearReviewRows,
  type YearReviewRow,
} from "../../lib/year-review-query";
import {
  CHECKOUT_PATH,
  checkoutMembers,
  otherTitle,
} from "../../lib/checkout-members";
import type { YearReviewData, YearReviewPerson } from "../../lib/year-review";
import { startCheckoutPhotos } from "./checkout-photos";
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
  rows: YearReviewRow[];
};

const YEAR = 2026;
const photoUrl = (path: string) =>
  supabase.storage.from("checkin-images").getPublicUrl(path).data.publicUrl;

/**
 * `/checkout/2026`(로그인한 나)과 `/checkout/2026/:memberId`(그 멤버)의 체크아웃 (#371, V140).
 * 남의 것은 장 이름의 "나"를 그 사람 이름으로 바꾸고, 아래에 "내 것으로" 칩을 둔다.
 */
export default function CheckoutPage({
  viewerId,
  memberId = viewerId,
  articles,
  activePoll,
}: Pick<CheckoutData, "articles" | "activePoll" | "viewerId"> & {
  memberId?: string;
}) {
  const [review, setReview] = useState<Review | null | "error">();
  const owner = memberId === viewerId;
  const vote = useCheckoutVote(activePoll, owner, viewerId);
  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;
    async function load() {
      try {
        const person = await fetchYearReviewPerson(YEAR, memberId, signal);
        if (!person) {
          if (!signal.aborted) setReview(null);
          return;
        }
        if (signal.aborted) return;
        const warmPhotos = startCheckoutPhotos(person, photoUrl, signal);
        const [shared, rows] = await Promise.all([
          fetchYearReview(YEAR, signal),
          fetchYearReviewRows(YEAR, signal),
        ]);
        if (signal.aborted) return;
        setReview({ person, shared, rows });
        void warmPhotos(
          shared?.shelves ?? [],
          owner && rows.some((row) => row.memberId !== viewerId)
            ? () => fetchOtherYearReviewCovers(YEAR, viewerId, signal)
            : undefined,
        ).catch(() => {
          // 미리 받기에 실패해도 장을 열면 브라우저가 사진을 요청한다.
        });
      } catch {
        if (!signal.aborted) setReview("error");
      }
    }
    void load();
    return () => request.abort();
  }, [memberId, owner, viewerId]);

  // 남의 주소인데 그 사람 체크아웃이 없으면 내 것으로 바꿔 연다
  if (!owner && review === null) return <Navigate to={CHECKOUT_PATH} replace />;
  if (review === "error")
    return <EmptyState kind="error" title="체크아웃을 불러오지 못했어요" />;
  if (review === undefined || vote === undefined)
    return <EmptyState kind="loading" title="체크아웃을 불러오는 중이에요" />;
  if (review === null)
    return <EmptyState kind="empty" title="아직 체크아웃을 준비하고 있어요" />;

  const { person, shared, rows } = review;
  const data: CheckoutData = {
    person,
    me: person,
    owner,
    records: rows.flatMap(({ memberId, who, record }) =>
      record.map(({ name, reason }) => ({ memberId, who, name, reason })),
    ),
    group: checkoutGroup(person, shared, articles),
    vote,
    articles,
    activePoll,
    memberId,
    viewerId,
    members: checkoutMembers(
      rows.map(({ memberId, who, record }) => ({
        memberId,
        who,
        records: record.map(({ name }) => name),
      })),
      viewerId,
    ),
    photoUrl,
    faces: checkoutFaces(person, articles),
    shelves: shared?.shelves ?? [],
    questions: shared?.questions ?? [],
  };
  const chapters = pickChapters(CHECKOUT_CHAPTERS, data).map((c) =>
    owner ? c : { ...c, title: otherTitle(c.title, person.who) },
  );
  return (
    <CheckoutStory
      key={chapters.map(({ id }) => id).join("-")}
      chapters={chapters}
      data={data}
      remember={owner}
      footer={
        owner ? undefined : (
          <Link
            to={CHECKOUT_PATH}
            className="inline-flex h-11 items-center rounded-paper-pill bg-paper-ink px-4 text-[13px] text-paper-white"
          >
            {person.who}의 체크아웃 보는 중 ·&nbsp;<b>내 것으로</b>
          </Link>
        )
      }
    />
  );
}
