import type { YearReviewPerson } from "./year-review";
import type { Retrospective } from "../types";
import type { PersonData } from "../components/checkout/chapters/person-data";

// App의 목록은 최근 글부터 오므로 같은 달이면 가장 먼저 올린 글을 남긴다.
export function checkoutFaces(
  person: YearReviewPerson,
  articles: Retrospective[],
) {
  const faces: NonNullable<PersonData["faces"]> = {};
  for (const article of articles) {
    if (
      article.member_id === person.memberId &&
      article.session.startsWith(`${person.year}-`)
    ) {
      faces[Number(article.session.slice(5))] = article.avatar;
    }
  }
  return faces;
}
