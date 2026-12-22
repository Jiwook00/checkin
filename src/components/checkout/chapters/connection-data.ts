import type {
  YearReviewData,
  YearReviewPerson,
  YearReviewShelf,
} from "../../../lib/year-review";

export type CheckoutConnectionData = Pick<
  YearReviewData,
  "shelves" | "questions"
> & {
  person: Pick<YearReviewPerson, "who" | "overlap">;
};

const MIN_DRAWER_ITEMS = 3;

export function personalDrawers({
  person,
  shelves,
}: {
  person: Pick<YearReviewPerson, "who">;
  shelves: YearReviewShelf[];
}) {
  return shelves
    .map((shelf) => ({
      ...shelf,
      items: shelf.items.filter((item) => item.entry.who === person.who),
    }))
    .filter((shelf) => shelf.items.length >= MIN_DRAWER_ITEMS)
    .sort((a, b) => b.items.length - a.items.length);
}

export function personalQuestions({
  person,
  questions,
}: CheckoutConnectionData) {
  return questions.flatMap((question) => {
    const mine = question.answers.find((answer) => answer.who === person.who);
    return mine
      ? [
          {
            ...question,
            mine,
            others: question.answers.filter(
              (answer) => answer.who !== person.who,
            ),
          },
        ]
      : [];
  });
}

export function overlapTopics(overlap: YearReviewPerson["overlap"]) {
  return overlap
    .filter(({ people }) => people.length > 0)
    .map(({ theme, people }) => ({
      theme,
      people: [...people].sort((a, b) => a.who.localeCompare(b.who, "ko")),
    }))
    .sort((a, b) => a.theme.localeCompare(b.theme, "ko"));
}
