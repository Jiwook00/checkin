import type { CssVars } from "../../record/cssVars";
import type { SceneProps } from "../../../lib/checkout-story";
import {
  type CheckoutConnectionData,
  overlapTopics,
  personalDrawers,
  personalQuestions,
} from "./connection-data";
import { shelfAccentMonth } from "../../../lib/checkout-peek";
import "./overlap.css";

type Props = SceneProps<CheckoutConnectionData>;
type Question = ReturnType<typeof personalQuestions>[number];
const at = (ms: number, from?: string, rot?: string): CssVars => ({
  "--d": `${ms}ms`,
  ...(from ? { "--from": from } : {}),
  ...(rot ? { "--rot": rot } : {}),
});
const monthColor = (month: number): CssVars => ({
  "--mc": `var(--color-month-${month})`,
  "--on": `var(--color-month-${month}-ink)`,
});

// 시안: 카드는 200ms부터 140ms 간격으로 한 장씩 옆에서 놓인다. 많으면 간격만 줄여 2초 안에 끝낸다
const CARD_START = 200;
const CARD_STEP = 140;
const CARD_MAX_MS = 2000;

export function DrawerScene({ data }: Props) {
  const drawers = personalDrawers(data);
  const total = drawers.reduce((n, { items }) => n + items.length, 0);
  const step = Math.min(CARD_STEP, CARD_MAX_MS / Math.max(1, total));
  let k = 0;
  return (
    <div className="space-y-6 pb-4">
      {drawers.map(({ key, title, items }) => (
        <section key={key}>
          <h2
            className="rv mb-3 flex items-baseline gap-2 text-xl font-black"
            style={at(Math.max(0, CARD_START - 120 + k * step))}
          >
            {title}
            <span className="text-sm font-bold text-paper-soft">
              {items.length}개
            </span>
          </h2>
          <ul className="grid grid-cols-2 gap-3">
            {items.map(({ name, sub, entry }, index) => (
              <li
                key={`${entry.retroId}-${index}`}
                className="rv sx min-w-0 overflow-hidden rounded-paper-field border border-paper-line bg-paper-card"
                style={at(CARD_START + k++ * step, "24px", "2deg")}
              >
                {entry.images[0] ? (
                  <img
                    src={entry.images[0]}
                    alt=""
                    className={`${key === "music" ? "aspect-square" : "aspect-[3/2]"} w-full object-cover`}
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className={`${key === "music" ? "aspect-square" : "aspect-[3/2]"} flex items-center justify-center bg-(--mc) p-3 text-center font-black break-words text-(--on)`}
                    style={monthColor(entry.month || shelfAccentMonth(key))}
                  >
                    {name}
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-bold" title={name}>
                      {name}
                    </span>
                    {sub && (
                      <span
                        className="block truncate text-xs text-paper-soft"
                        title={sub}
                      >
                        {sub}
                      </span>
                    )}
                  </span>
                  {entry.month > 0 && (
                    <span className="shrink-0 text-xs text-paper-soft">
                      {entry.month}월
                    </span>
                  )}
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

const NEXT_HINT = "다음 장에서 같은 질문에 다른 사람은 뭐라고 했는지 ›";

/** 시안: 질문이 먼저 차례로 깔리고(70ms 간격), 내 답이 500ms부터 260ms 간격으로 옆에서 들어온다. 하나뿐이면 질문 → 답(700) → 메모(1000) → 안내(1300) */
export function QuestionsScene({ data }: Props) {
  const questions = personalQuestions(data);
  const one = questions.length === 1;
  const hintAt = one ? 1300 : 500 + questions.length * 260 + 200;
  return (
    <div className="flex min-h-full flex-col">
      <div className={one ? "my-auto pb-12" : "space-y-5 pb-4"}>
        {questions.map(({ month, question, mine }, index) => (
          <section key={month} className="border-b border-paper-line pb-4">
            <div className="rv" style={at(index * 70)}>
              <QuestionTitle month={month} question={question} />
            </div>
            <div
              className="rv sx"
              style={one ? at(700, "0px") : at(500 + index * 260, "28px")}
            >
              <p
                className={
                  one
                    ? "mt-4 text-3xl leading-snug font-black"
                    : "mt-2 text-lg font-black"
                }
              >
                {mine.answer}
              </p>
            </div>
            {mine.note && (
              <p
                className="rv mt-1 text-sm text-paper-soft"
                style={at(one ? 1000 : 500 + index * 260 + 60)}
              >
                {mine.note}
              </p>
            )}
          </section>
        ))}
      </div>
      <p
        className="rv mt-auto pb-2 text-[13px] text-paper-soft"
        style={at(hintAt)}
      >
        {NEXT_HINT}
      </p>
    </div>
  );
}

const ShareNote = ({ start }: { start: number }) => (
  <p className="rv mt-auto pt-5 text-xs text-paper-soft" style={at(start)}>
    다른 사람 이름이 나오는 장이라 공유 이미지에는 넣지 않아요.
  </p>
);

type Answer = Question["mine"];

/** 질문 제목 → 내 답(260ms) → 다른 사람 답(140ms씩) 순서로 나타날 시각을 미리 정한다 */
function answerTimeline(questions: Question[]) {
  let d = 0;
  const blocks = questions.map(({ month, question, mine, others }) => {
    const head = d;
    d += 120;
    const rows = [mine, ...others].map((answer: Answer, index) => {
      const row = { answer, index, at: d };
      d += index === 0 ? 260 : 140;
      return row;
    });
    d += 120;
    return { month, question, head, rows };
  });
  return { blocks, end: d };
}

/** 시안: 질문마다 제목 → 내 답 → 다른 사람 답이 한 줄씩. 개수가 많아도 간격을 줄이지 않고 끝까지 차례로 */
export function AnswersScene({ data }: Props) {
  const { blocks, end } = answerTimeline(personalQuestions(data));
  return (
    <>
      <div className="space-y-5">
        {blocks.map(({ month, question, head, rows }) => (
          <section key={month} className="space-y-2">
            <div className="rv" style={at(head)}>
              <QuestionTitle month={month} question={question} />
            </div>
            <ul className="divide-y divide-paper-line">
              {rows.map(({ answer, index, at: when }) => (
                <li
                  key={`${answer.entry.retroId}-${index}`}
                  className="rv sx grid grid-cols-[5rem_minmax(0,1fr)] gap-2 py-2 text-sm"
                  style={at(when, index === 0 ? "0px" : "20px")}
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
      <p className="rv mt-auto pt-5 text-xs text-paper-soft" style={at(end)}>
        다른 사람 이름이 나오는 장이라 공유 이미지에는 넣지 않아요.
      </p>
    </>
  );
}

export function OverlapScene({ data }: Props) {
  const topics = overlapTopics(data.person.overlap);
  // 시안의 박자를 유지하되, 주제가 많아도 마지막까지 차례로 나타난다.
  const step = Math.min(147, 1050 / topics.length);
  const end = 130 + topics.length * step + 140;
  const [first] = topics;
  const other =
    topics.length === 1 && first?.people.length === 1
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
      <div>
        <div
          className="rv border-b border-paper-line pb-4"
          style={at(0, "7px")}
        >
          <p className="text-[33px] leading-tight font-extrabold break-words tracking-tight">
            {data.person.who}
          </p>
          <p className="mt-1 text-[15px] text-paper-soft">
            {
              new Set(
                topics.flatMap(({ people }) =>
                  people.map(({ memberId }) => memberId),
                ),
              ).size
            }
            명과 겹친 {topics.length}개 주제
          </p>
        </div>
        <div className="ml-2.5">
          {topics.map(({ theme, people }, index) => {
            const start = 130 + index * step;
            const nameStep = Math.min(28, 140 / people.length);
            return (
              <section key={theme} className="relative pl-5 pt-5 pb-3.5">
                <span
                  aria-hidden="true"
                  className="overlap-stem absolute inset-y-0 left-0 w-px origin-top bg-paper-line"
                  style={at(start)}
                />
                <span
                  aria-hidden="true"
                  className="overlap-tick absolute top-[33px] left-0 h-px w-3 origin-left bg-paper-soft"
                  style={at(start + 65)}
                />
                <h2
                  className="rv text-2xl leading-tight font-bold break-words tracking-tight"
                  style={at(start + 65, "7px")}
                >
                  {theme}
                </h2>
                <ul className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-base leading-snug font-medium break-words">
                  {people.map(({ memberId, who }, slot) => (
                    <li
                      key={memberId}
                      className="rv max-w-full"
                      style={at(start + 170 + slot * nameStep, "7px")}
                    >
                      {who}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {shared?.answer && (
          <section
            className="rv mt-6 rounded-paper-card border border-paper-line bg-paper-card p-4"
            style={at(end)}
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
      <ShareNote start={end} />
    </>
  );
}
