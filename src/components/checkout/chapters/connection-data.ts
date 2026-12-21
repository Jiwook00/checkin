import type {
  YearReviewData,
  YearReviewPerson,
} from "../../../lib/year-review";

export type CheckoutConnectionData = Pick<
  YearReviewData,
  "shelves" | "questions"
> & {
  person: Pick<YearReviewPerson, "who" | "overlap">;
};

const MIN_DRAWER_ITEMS = 3;

export function personalDrawers({ person, shelves }: CheckoutConnectionData) {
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

export function overlapBranches(overlap: YearReviewPerson["overlap"]) {
  const counts = new Map<string, number>();
  for (const { people } of overlap) {
    for (const { memberId } of people) {
      counts.set(memberId, (counts.get(memberId) ?? 0) + 1);
    }
  }
  const shown = new Set<string>();
  return [...overlap]
    .filter(({ people }) => people.length)
    .sort((a, b) => b.people.length - a.people.length)
    .slice(0, 4)
    .map(({ theme, people }) => {
      const visible = [...people]
        .sort(
          (a, b) =>
            Number(shown.has(a.memberId)) - Number(shown.has(b.memberId)) ||
            (counts.get(b.memberId) ?? 0) - (counts.get(a.memberId) ?? 0) ||
            a.who.localeCompare(b.who, "ko"),
        )
        .slice(0, people.length > 3 ? 2 : 3);
      for (const { memberId } of visible) shown.add(memberId);
      return { theme, people: visible, hidden: people.length - visible.length };
    });
}
