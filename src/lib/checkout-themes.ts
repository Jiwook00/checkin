import type { YearReviewTheme } from "./year-review";

export function orderThemePeople(
  people: string[],
  matches: YearReviewTheme["people"],
): YearReviewTheme["people"] {
  const memberOrder = new Map(people.map((who, index) => [who, index]));
  return matches
    .filter(({ entries }) => entries.length > 0)
    .sort(
      (a, b) =>
        (memberOrder.get(a.who) ?? people.length) -
        (memberOrder.get(b.who) ?? people.length),
    )
    .map(({ who, entries }) => ({
      who,
      entries: [...entries].sort((a, b) => a.month - b.month),
    }));
}
