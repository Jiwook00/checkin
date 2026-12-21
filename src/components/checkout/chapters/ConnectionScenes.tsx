import type { CssVars } from "../../record/cssVars";
import type { SceneProps } from "../../../lib/checkout-story";
import {
  type CheckoutConnectionData,
  overlapBranches,
  personalDrawers,
  personalQuestions,
} from "./connection-data";

type Props = SceneProps<CheckoutConnectionData>;
type Question = ReturnType<typeof personalQuestions>[number];
type Branch = ReturnType<typeof overlapBranches>[number];

const delay = (index: number): CssVars => ({
  "--d": `${Math.min(index, 6) * 75}ms`,
});
const monthColor = (month: number): CssVars => ({
  "--mc": `var(--color-month-${month})`,
  "--on": `var(--color-month-${month}-ink)`,
});

export function DrawerScene({ data }: Props) {
  return (
    <div className="space-y-6 pb-4">
      {personalDrawers(data).map(({ key, title, items }) => (
        <section key={key}>
          <h2 className="rv mb-3 flex items-baseline gap-2 text-xl font-black">
            {title}
            <span className="text-sm font-bold text-paper-soft">
              {items.length}개
            </span>
          </h2>
          <ul className="grid grid-cols-2 gap-3">
            {items.map(({ name, entry }, index) => (
              <li
                key={`${entry.retroId}-${index}`}
                className="rv min-w-0 overflow-hidden rounded-paper-field border border-paper-line bg-paper-card"
                style={delay(index)}
              >
                {entry.images[0] ? (
                  <img
                    src={entry.images[0]}
                    alt=""
                    className="aspect-[3/2] w-full object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex aspect-[3/2] items-center justify-center bg-(--mc) p-3 text-center font-black break-words text-(--on)"
                    style={monthColor(entry.month)}
                  >
                    {name}
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-2 px-3 py-2 text-sm">
                  <span className="truncate font-bold" title={name}>
                    {name}
                  </span>
                  <span className="shrink-0 text-xs text-paper-soft">
                    {entry.month}월
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function QuestionTitle({
  month,
  question,
}: Pick<Question, "month" | "question">) {
  return (
    <h2 className="flex items-baseline gap-2 text-sm font-bold text-paper-soft">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-(--mc)"
        style={monthColor(month)}
      />
      <span>
        {month}월 · <span>{question}</span>
      </span>
    </h2>
  );
}

export function QuestionsScene({ data }: Props) {
  const questions = personalQuestions(data);
  const one = questions.length === 1;
  return (
    <div className={one ? "my-auto pb-12" : "space-y-5 pb-4"}>
      {questions.map(({ month, question, mine }, index) => (
        <section
          key={month}
          className="rv border-b border-paper-line pb-4"
          style={delay(index)}
        >
          <QuestionTitle month={month} question={question} />
          <p
            className={
              one
                ? "mt-4 text-3xl leading-snug font-black"
                : "mt-2 text-lg font-black"
            }
          >
            {mine.answer}
          </p>
          {mine.note && (
            <p className="mt-1 text-sm text-paper-soft">{mine.note}</p>
          )}
        </section>
      ))}
    </div>
  );
}

const ShareNote = () => (
  <p className="rv mt-auto pt-5 text-xs text-paper-soft">
    다른 사람 이름이 나오는 장이라 공유 이미지에는 넣지 않아요.
  </p>
);

export function AnswersScene({ data }: Props) {
  return (
    <>
      <div className="space-y-5">
        {personalQuestions(data).map(({ month, question, mine, others }) => (
          <section key={month} className="space-y-2">
            <QuestionTitle month={month} question={question} />
            <ul className="divide-y divide-paper-line">
              {[mine, ...others].map((answer, index) => (
                <li
                  key={`${answer.entry.retroId}-${index}`}
                  className="rv grid grid-cols-[5rem_minmax(0,1fr)] gap-2 py-2 text-sm"
                  style={delay(index)}
                >
                  <span className="font-bold break-words text-paper-soft">
                    {answer.who}
                  </span>
                  {index === 0 ? (
                    <strong>{answer.answer}</strong>
                  ) : (
                    <span>{answer.answer}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <ShareNote />
    </>
  );
}

function BranchRow({
  branches,
  above,
}: {
  branches: Branch[];
  above?: boolean;
}) {
  if (!branches.length) return null;
  const two = branches.length === 2;
  return (
    <div
      className={`rv relative grid gap-3 ${two ? "grid-cols-2" : "grid-cols-1"}`}
    >
      {two && (
        <div
          aria-hidden="true"
          className={`absolute inset-x-[calc(25%_-_3px)] border-t border-paper-line ${above ? "bottom-0" : "top-0"}`}
        />
      )}
      {branches.map(({ theme, people, hidden }) => (
        <section
          key={theme}
          className={`flex min-w-0 items-center ${above ? "flex-col-reverse" : "flex-col"}`}
        >
          <span aria-hidden="true" className="h-4 border-l border-paper-line" />
          <h2 className="max-w-full rounded-paper-field border border-paper-ink bg-paper-card px-2 py-1 text-center text-sm font-black break-words">
            {theme}
          </h2>
          <span aria-hidden="true" className="h-3 border-l border-paper-line" />
          <ul className="flex flex-wrap justify-center gap-1">
            {people.map(({ memberId, who }) => (
              <li
                key={memberId}
                className="max-w-full rounded-paper-pill bg-paper-card px-2 py-1 text-xs font-bold break-words"
              >
                {who}
              </li>
            ))}
            {hidden > 0 && (
              <li className="px-2 py-1 text-xs text-paper-soft">
                외 {hidden}명
              </li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function OverlapScene({ data }: Props) {
  const branches = overlapBranches(data.person.overlap);
  const split = Math.ceil(branches.length / 2);
  const [first] = branches;
  const other =
    branches.length === 1 && first?.people.length === 1
      ? first.people[0]
      : undefined;
  const shared = other
    ? personalQuestions(data)
        .map((q) => ({
          ...q,
          answer: q.others.find(({ who }) => who === other.who),
        }))
        .find((q) => q.answer)
    : undefined;
  return (
    <>
      <div className="my-auto py-8">
        <BranchRow branches={branches.slice(0, split)} above />
        <div className="rv flex flex-col items-center" style={delay(1)}>
          <span aria-hidden="true" className="h-5 border-l border-paper-line" />
          <p className="max-w-full rounded-paper-pill bg-paper-ink px-5 py-2 text-base font-black break-words text-paper-card">
            {data.person.who}
          </p>
          {branches.length > split && (
            <span
              aria-hidden="true"
              className="h-5 border-l border-paper-line"
            />
          )}
        </div>
        <BranchRow branches={branches.slice(split)} />
        {shared?.answer && (
          <section
            className="rv mt-6 rounded-paper-card border border-paper-line bg-paper-card p-4"
            style={delay(3)}
          >
            <QuestionTitle month={shared.month} question={shared.question} />
            <dl className="mt-3 space-y-2 text-sm">
              {[shared.mine, shared.answer].map(({ who, answer }) => (
                <div
                  key={who}
                  className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2"
                >
                  <dt className="font-bold break-words text-paper-soft">
                    {who}
                  </dt>
                  <dd>{answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
      <ShareNote />
    </>
  );
}
