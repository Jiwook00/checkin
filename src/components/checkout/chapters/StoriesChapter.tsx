import type { SceneProps } from "../../../lib/checkout-story";
import { monthLabel, storyBridge } from "../../../lib/checkout-person-chapters";
import type { YearReviewPerson } from "../../../lib/year-review";
import type { CssVars } from "../../record/cssVars";
import type { PersonData } from "./person-data";
import "./chapters.css";

type Story = YearReviewPerson["stories"][number];

function Card({
  month,
  text,
  big,
  delay,
}: {
  month: number;
  text: string;
  big: boolean;
  delay: number;
}) {
  return (
    <div
      className={`rv rounded-paper-card border border-paper-line bg-paper-card ${big ? "px-5 py-4" : "px-4 py-3"}`}
      style={{ "--d": `${delay}ms` } as CssVars}
    >
      <p className="flex items-center gap-2 text-sm font-black">
        <i
          aria-hidden="true"
          className="size-2.5 rounded-[2px]"
          style={{ background: `var(--color-month-${month})` }}
        />
        {monthLabel(month)}
      </p>
      <p
        className={`mt-1.5 leading-relaxed font-bold break-keep [overflow-wrap:anywhere] ${big ? "text-lg" : "text-[15px]"}`}
      >
        {text}
      </p>
    </div>
  );
}

// 시안: 선은 500ms에 시작해 1.5초 동안 내려오고, 사이 달은 선이 지나는 자리에서 켜지고, 끝 카드는 선이 닿기 100ms 전에 놓인다
const LINE_AT = 500;
const LINE_MS = 1500;
const STORY_MS = 2600;

function StoryBlock({
  story,
  big,
  offset,
}: {
  story: Story;
  big: boolean;
  offset: number;
}) {
  const bridge = storyBridge(story);
  return (
    <section className="min-w-0">
      <h3
        className="rv mb-2 text-sm font-bold text-paper-soft"
        style={{ "--d": `${offset}ms` } as CssVars}
      >
        {story.title}
      </h3>
      <Card
        month={story.from.month}
        text={story.from.text}
        big={big}
        delay={offset}
      />
      <div className={`relative ml-4 ${big ? "py-5" : "py-3"} pl-6`}>
        <span
          aria-hidden="true"
          className="vline absolute top-0 bottom-0 left-0 w-px bg-paper-ink"
          style={
            {
              "--d": `${offset + LINE_AT}ms`,
              "--dur": `${LINE_MS}ms`,
            } as CssVars
          }
        />
        <p
          className="rv text-[15px] font-black"
          style={{ "--d": `${offset + LINE_AT + 200}ms` } as CssVars}
        >
          {bridge.gap}
        </p>
        {bridge.between.map((s, i) => (
          <p
            key={s.month}
            className="rv mt-1 text-sm text-paper-soft"
            style={
              {
                "--d": `${offset + LINE_AT + (LINE_MS * (i + 1)) / (bridge.between.length + 1)}ms`,
              } as CssVars
            }
          >
            <span className="mr-2 font-bold text-paper-ink">
              {monthLabel(s.month)}
            </span>
            {s.text}
          </p>
        ))}
      </div>
      <Card
        month={story.to.month}
        text={story.to.text}
        big={big}
        delay={offset + LINE_AT + LINE_MS - 100}
      />
    </section>
  );
}

export default function StoriesScene({ data }: SceneProps<PersonData>) {
  const { stories } = data.person;
  return (
    <div className={stories.length > 1 ? "space-y-6" : ""}>
      {stories.map((s, i) => (
        <StoryBlock
          key={s.title}
          story={s}
          big={stories.length === 1}
          offset={i * STORY_MS}
        />
      ))}
    </div>
  );
}
