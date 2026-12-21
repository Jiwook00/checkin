// 체크아웃 자주 쓴 말·많이 쓴 주제·나의 한 줄들·이어진 이야기 장의 규칙 (#330, docs/acceptance.md V110~V115)
//
// 장이 받는 데이터는 `YearReviewPerson`(src/lib/year-review.ts)이다. 이 파일은 그 값을 화면에 놓을 모양으로만 바꾼다.
import type { YearReviewPerson } from "./year-review";

export const THEMES_SHOWN = 5;
export const WORD_SENTENCES_SHOWN = 7;

export const monthLabel = (month: number) => `${month}월`;

/** 이어진 달은 "4–10월", 한 달이면 "5월" */
export const rangeLabel = (from: number, to: number) =>
  from === to ? monthLabel(from) : `${from}–${to}월`;

type PersonPart<K extends keyof YearReviewPerson> = Pick<YearReviewPerson, K>;

export const hasWords = ({ words }: PersonPart<"words">) =>
  words !== null && words.list.length > 0 && words.sentences.length > 0;
export const hasThemes = ({ themes }: PersonPart<"themes">) =>
  themes.length > 0;
export const hasLines = ({ lines }: PersonPart<"lines">) => lines.length > 0;
export const hasStories = ({ stories }: PersonPart<"stories">) =>
  stories.length > 0;

/** 문장 안에서 밑줄(밑칠) 칠 글자를 가운데로 두고 앞뒤로 나눈다. 글자가 문장에 없으면 나누지 않는다 */
export function underlineParts(text: string, mark: string) {
  const at = mark ? text.indexOf(mark) : -1;
  if (at === -1) return { before: text, mark: "", after: "" };
  return {
    before: text.slice(0, at),
    mark,
    after: text.slice(at + mark.length),
  };
}

export function themeRows(themes: YearReviewPerson["themes"]) {
  return themes.slice(0, THEMES_SHOWN).map((t) => ({
    title: t.title,
    label: `${t.months.length}개월`,
    quote: t.quote,
  }));
}

export type LineRow =
  | { kind: "line"; line: YearReviewPerson["lines"][number] }
  | { kind: "gap"; label: string; blank: boolean };

/**
 * 한 줄들을 달 순서로 놓는다. 글 없는 달이 하나면 "빈칸" 한 줄, 이어지면 "4–10월"로 접는다.
 * 달은 1월부터 `lastMonth`(그해 마지막 모임 달)까지 본다.
 */
export function foldLines(
  lines: YearReviewPerson["lines"],
  lastMonth: number,
): LineRow[] {
  const byMonth = new Map(lines.map((l) => [l.month, l]));
  const end = Math.max(lastMonth, ...lines.map((l) => l.month));
  const rows: LineRow[] = [];
  for (let m = 1; m <= end; m++) {
    const line = byMonth.get(m);
    if (line) {
      rows.push({ kind: "line", line });
      continue;
    }
    let to = m;
    while (to + 1 <= end && !byMonth.has(to + 1)) to++;
    rows.push({ kind: "gap", label: rangeLabel(m, to), blank: to === m });
    m = to;
  }
  return rows;
}

/** 첫 달 카드와 끝 달 카드 사이: "N달 뒤"와 사이에 낀 달들 */
export function storyBridge(story: YearReviewPerson["stories"][number]) {
  const a = story.from.month;
  const b = story.to.month;
  return {
    gap: `${b - a}달 뒤`,
    between: story.steps.filter((s) => s.month > a && s.month < b),
  };
}
