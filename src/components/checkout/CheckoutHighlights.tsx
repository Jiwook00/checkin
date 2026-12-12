import { useRef, useState } from "react";
import { personTone } from "../../lib/checkout-peek";
import { orderThemePeople } from "../../lib/checkout-themes";
import type {
  YearReviewData,
  YearReviewQuestion,
  YearReviewTheme,
} from "../../lib/year-review";
import type { CssVars } from "../record/cssVars";
import CheckoutPeek, { type PeekItem } from "./CheckoutPeek";
import CheckoutSectionHeading from "./CheckoutSectionHeading";

interface Selection {
  kicker: string;
  month: number;
  item: PeekItem;
}

type OpenPeek = (opener: HTMLButtonElement, selection: Selection) => void;

const focus = "focus-visible:outline-2 focus-visible:outline-paper-ink";

function monthColors(month: number): CssVars {
  return {
    "--mc": `var(--color-month-${month})`,
    "--on": `var(--color-month-${month}-ink)`,
  };
}

function PersonFace({ who, people }: { who: string; people: string[] }) {
  return (
    <span
      aria-hidden="true"
      style={monthColors(personTone(people, who))}
      className="grid size-8 shrink-0 place-items-center rounded-full bg-(--mc) text-[13px] font-bold text-(--on)"
    >
      {[...who][0]}
    </span>
  );
}

export default function CheckoutHighlights({
  review,
}: {
  review: YearReviewData;
}) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const openPeek: OpenPeek = (button, next) => {
    opener.current = button;
    setSelection(next);
  };
  const questions = review.questions.filter(
    ({ answers }) => answers.length > 0,
  );
  const themes = review.themes
    .map((theme) => ({
      ...theme,
      people: orderThemePeople(review.people, theme.people),
    }))
    .filter(({ people }) => people.length > 0);

  return (
    <>
      {questions.length > 0 && (
        <section
          aria-labelledby="checkout-questions"
          className="flex min-w-0 flex-col gap-4 lg:gap-8"
        >
          <CheckoutSectionHeading
            id="checkout-questions"
            number="03"
            name="공통 질문 모아보기"
            title="같은 질문, 다른 대답"
          />
          <div className="grid min-w-0 gap-4">
            {questions.map((question) => (
              <QuestionCard
                key={`${question.month}:${question.question}`}
                question={question}
                people={review.people}
                openPeek={openPeek}
              />
            ))}
          </div>
        </section>
      )}
      {themes.length > 0 && (
        <Themes themes={themes} people={review.people} openPeek={openPeek} />
      )}
      <CheckoutPeek
        open={selection !== null}
        kicker={selection?.kicker ?? ""}
        items={selection ? [selection.item] : []}
        index={0}
        year={review.year}
        people={review.people}
        accentMonth={selection?.month ?? 1}
        onIndexChange={() => {}}
        onClose={() => {
          setSelection(null);
          opener.current?.focus({ preventScroll: true });
        }}
      />
    </>
  );
}

function QuestionCard({
  question: { month, question, answers },
  people,
  openPeek,
}: {
  question: YearReviewQuestion;
  people: string[];
  openPeek: OpenPeek;
}) {
  const [active, setActive] = useState(0);
  return (
    <div className="grid min-w-0 gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-6 lg:rounded-paper-card lg:border lg:border-paper-line lg:bg-paper-card lg:p-6">
      <div className="flex flex-col items-start gap-2">
        <span
          style={monthColors(month)}
          className="rounded-paper-pill bg-(--mc) px-2.5 py-0.5 text-xs font-bold text-(--on)"
        >
          {month}월
        </span>
        <h3 className="text-base leading-snug font-bold wrap-anywhere lg:text-[19px]">
          {question}
        </h3>
      </div>
      <ul
        role="list"
        aria-label={question}
        onScroll={(event) => {
          const row = event.currentTarget;
          const step =
            row.firstElementChild?.getBoundingClientRect().width ?? 0;
          setActive(Math.round(row.scrollLeft / (step + 10)));
        }}
        className={`flex min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] lg:grid lg:grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] lg:overflow-visible [&::-webkit-scrollbar]:hidden ${answers.length > 1 ? "after:w-[max(0px,calc(100%-280px))] after:shrink-0 lg:after:hidden" : ""}`}
      >
        {answers.map(({ who, answer, note, entry }) => (
          <li
            key={`${entry.retroId}:${answer}`}
            className="w-[min(100%,270px)] shrink-0 snap-start snap-always lg:w-auto"
          >
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={(event) =>
                openPeek(event.currentTarget, {
                  kicker: `${month}월 공통 질문`,
                  month,
                  item: { key: entry.retroId, title: answer, entries: [entry] },
                })
              }
              className={`flex h-full min-h-11 w-full cursor-pointer items-start gap-2.5 rounded-paper-menu border border-paper-line bg-paper-card p-3.5 text-left hover:border-paper-soft focus-visible:-outline-offset-2 lg:gap-3 lg:rounded-paper-field lg:border-transparent lg:bg-paper-bg lg:hover:border-paper-soft ${focus}`}
            >
              <PersonFace who={who} people={people} />
              <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
                <span className="text-xs text-paper-soft">{who}</span>
                <span className="text-[15px] leading-snug font-bold">
                  {answer}
                </span>
                <span className="text-xs leading-normal text-paper-soft lg:text-[13px]">
                  {note}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {answers.length > 1 && (
        <div
          aria-hidden="true"
          className="flex justify-center gap-1.5 py-0.5 lg:hidden"
        >
          {answers.map(({ entry, answer }, index) => (
            <span
              key={`${entry.retroId}:${answer}`}
              className={`h-1.5 rounded-full ${index === active ? "w-4.5 bg-paper-ink" : "w-1.5 bg-paper-line"}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Themes({
  themes,
  people,
  openPeek,
}: {
  themes: YearReviewTheme[];
  people: string[];
  openPeek: OpenPeek;
}) {
  return (
    <section
      aria-labelledby="checkout-themes"
      className="flex min-w-0 flex-col gap-3 border-t border-paper-line pt-4 lg:gap-8 lg:border-0 lg:pt-0"
    >
      <div className="flex flex-col gap-2">
        <CheckoutSectionHeading
          id="checkout-themes"
          number="04"
          name="우리의 교집합"
          title="올해 우리가 같이 붙잡고 있던 것들"
        />
        <p className="hidden text-base text-paper-soft lg:block">
          점을 누르면 그 사람의 이야기가, 주제 이름을 누르면 모두의 이야기가
          옆에 모여요.
        </p>
      </div>
      <div className="hidden rounded-paper-card border border-paper-line bg-paper-card px-6 py-3 lg:block">
        <table
          aria-labelledby="checkout-themes"
          className="w-full table-fixed text-left"
        >
          <thead className="border-b-2 border-paper-ink">
            <tr>
              <th
                scope="col"
                className="w-[24%] py-3 text-[13px] text-paper-soft"
              >
                주제
              </th>
              {people.map((who) => (
                <th
                  key={who}
                  scope="col"
                  className="w-[52px] py-3 text-center text-xs wrap-anywhere"
                >
                  {who}
                </th>
              ))}
              <th scope="col" className="py-3 pl-4 text-[13px] text-paper-soft">
                한 장면
              </th>
            </tr>
          </thead>
          <tbody>
            {themes.map((theme) => (
              <tr
                key={theme.title}
                className="border-b border-paper-context last:border-b-0"
              >
                <th scope="row" className="py-2">
                  <ThemeButton theme={theme} openPeek={openPeek} />
                </th>
                {people.map((who) => {
                  const person = theme.people.find(
                    (match) => match.who === who,
                  );
                  return (
                    <td key={who} className="text-center">
                      {person ? (
                        <ThemePerson
                          theme={theme}
                          person={person}
                          people={people}
                          openPeek={openPeek}
                          dot
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="inline-block size-[18px] rounded-full border border-paper-line align-middle"
                        />
                      )}
                    </td>
                  );
                })}
                <td className="py-2 pl-4 text-[13px] leading-normal wrap-anywhere text-paper-soft">
                  {theme.quote}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-2.5 lg:hidden">
        {themes.map((theme) => (
          <article
            key={theme.title}
            className="relative grid gap-2 rounded-paper-menu border border-paper-line bg-paper-card px-3.5 pb-3.5"
          >
            <ThemeButton theme={theme} openPeek={openPeek} />
            <div className="flex flex-wrap gap-1.5">
              {theme.people.map((person) => (
                <ThemePerson
                  key={person.who}
                  theme={theme}
                  person={person}
                  people={people}
                  openPeek={openPeek}
                />
              ))}
            </div>
            <p className="text-xs leading-normal wrap-anywhere text-paper-soft">
              {theme.quote}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function ThemeButton({
  theme,
  openPeek,
}: {
  theme: YearReviewTheme;
  openPeek: OpenPeek;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={(event) =>
        openPeek(event.currentTarget, {
          kicker: `우리의 교집합 · ${theme.people.length}명`,
          month: 1,
          item: {
            key: theme.title,
            title: theme.title,
            entries: theme.people.flatMap(({ entries }) => entries),
          },
        })
      }
      className={`flex min-h-11 w-full cursor-pointer flex-wrap items-baseline justify-between gap-x-2 rounded-paper-field py-2 text-left wrap-anywhere after:absolute after:inset-0 after:rounded-paper-menu hover:underline lg:flex-col lg:items-start lg:gap-0.5 lg:px-2 lg:after:hidden ${focus}`}
    >
      <span className="font-bold">{theme.title}</span>
      <span className="text-xs font-normal text-paper-soft">
        {theme.people.length}명 · {theme.when}
      </span>
    </button>
  );
}

function ThemePerson({
  theme,
  person: { who, entries },
  people,
  openPeek,
  dot = false,
}: {
  theme: YearReviewTheme;
  person: YearReviewTheme["people"][number];
  people: string[];
  openPeek: OpenPeek;
  dot?: boolean;
}) {
  const tone = personTone(people, who);
  return (
    <button
      type="button"
      aria-label={`${who} · ${theme.title}`}
      aria-haspopup="dialog"
      onClick={(event) =>
        openPeek(event.currentTarget, {
          kicker: `우리의 교집합 · ${theme.title}`,
          month: tone,
          item: {
            key: `${theme.title}:${who}`,
            title: `${who}의 ${theme.title}`,
            entries,
          },
        })
      }
      className={`group cursor-pointer rounded-paper-pill ${dot ? "inline-grid size-11 place-items-center align-middle" : "relative z-10 flex min-h-11 min-w-11 items-center gap-1.5 border border-paper-line bg-paper-bg pr-3 pl-1.5 text-[13px] font-bold hover:border-paper-soft"} ${focus}`}
    >
      {dot ? (
        <span
          aria-hidden="true"
          style={monthColors(tone)}
          className="size-5 rounded-full bg-(--mc) motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:scale-[1.4] motion-safe:group-focus-visible:scale-[1.4]"
        />
      ) : (
        <>
          <PersonFace who={who} people={people} />
          <span className="wrap-anywhere">{who}</span>
        </>
      )}
    </button>
  );
}
