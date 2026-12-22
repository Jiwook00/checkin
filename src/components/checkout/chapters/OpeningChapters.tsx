import { useContext, useEffect, useState } from "react";
import {
  coverStrip,
  getCheckoutFace,
  pickCover,
  type CoverLine,
} from "../../../lib/checkout-cover";
import {
  StoryArrival,
  type Phase,
  type SceneProps,
} from "../../../lib/checkout-story";
import EmotionBlob from "../../EmotionBlob";
import type { CssVars } from "../../record/cssVars";
import type { CheckoutData } from "../checkout-chapters";

const fmt = new Intl.NumberFormat("ko-KR");
const delay = (ms: number): CssVars => ({ "--d": `${ms}ms` });
const monthColor = (month: number): CssVars => ({
  "--month": `var(--color-month-${month})`,
  "--month-ink": `var(--color-month-${month}-ink)`,
});

// 표지 시안(정돈한 콜라주): 위 격자 120ms부터, 아래 격자 380ms부터 70ms 간격, 얼굴 띠 700ms부터 45ms 간격
const rise = (ms: number, from = "8px"): CssVars => ({
  "--d": `${ms}ms`,
  "--from": from,
});
const card = "rounded border border-paper-line bg-paper-card";

type Cell =
  | { kind: "photo"; src: string; position: string }
  | { kind: "number"; value: string; unit: string };

function CoverCell({
  cell,
  photoUrl,
}: {
  cell: Cell;
  photoUrl: (path: string) => string;
}) {
  if (cell.kind === "photo")
    return (
      <img
        src={photoUrl(cell.src)}
        fetchPriority="high"
        alt=""
        className="size-full rounded object-cover"
        style={{ objectPosition: cell.position }}
      />
    );
  return (
    <div
      className={`${card} flex size-full flex-col items-start justify-end gap-0.5 px-3 py-2.5`}
    >
      <b
        data-morph={`num-${cell.unit}`}
        className="font-paper-display text-[28px] leading-none font-normal tracking-[-0.02em]"
      >
        {cell.value}
      </b>
      <span className="text-[11px] text-paper-soft">{cell.unit}</span>
    </div>
  );
}

function LineCard({ line, big }: { line: CoverLine; big: boolean }) {
  const tone = line.month
    ? monthColor(line.month)
    : {
        "--month": "var(--color-paper-soft)",
        "--month-ink": "var(--color-paper-card)",
      };
  if (big)
    return (
      <div className="flex flex-col items-start gap-3 px-1 pb-7" style={tone}>
        <span className="rounded-paper-pill bg-(--month) px-2.5 py-1 text-xs font-bold text-(--month-ink)">
          {line.label}
        </span>
        <p className="text-[26px] leading-[1.4] font-bold tracking-[-0.01em] break-keep">
          {line.text}
        </p>
      </div>
    );
  return (
    <div
      className={`${card} flex items-baseline gap-2.5 px-3.5 py-3`}
      style={tone}
    >
      <span className="shrink-0 text-[11px] font-bold text-(--month)">
        {line.label}
      </span>
      <p className="text-[17px] leading-normal font-bold tracking-[-0.01em] break-keep">
        {line.text}
      </p>
    </div>
  );
}

// 사진 수로 정한 틀마다 위·아래 격자에 놓을 칸 (V104). 칸 순서가 자리 순서다
const TOP_GRID = {
  full: "grid-cols-[2fr_1fr_1fr] grid-rows-2 [&>:first-child]:row-span-2 [&>:nth-child(2)]:col-span-2",
  mid: "grid-cols-[2fr_1fr] grid-rows-2 [&>:first-child]:row-span-2",
  one: "grid-cols-[2fr_1fr] grid-rows-2 [&>:first-child]:row-span-2",
} as const;

export function Cover({
  data: { person, faces, photoUrl },
}: SceneProps<CheckoutData>) {
  const { year, who, numbers } = person;
  const { tier, photos, positions, line, stats } = pickCover(person);
  const photo = (i: number): Cell[] =>
    photos[i]
      ? [{ kind: "photo", src: photos[i], position: positions[i]! }]
      : [];
  const stat = (i: number): Cell[] =>
    stats[i] ? [{ kind: "number", ...stats[i] }] : [];
  const top: Cell[] =
    tier === "full"
      ? [...photo(0), ...photo(1), ...photo(2), ...stat(0)]
      : tier === "mid" && photos.length === 3
        ? [...photo(0), ...photo(1), ...stat(0)]
        : [...photo(0), ...stat(0), ...stat(1)];
  const bottom: Cell[] =
    tier === "full"
      ? [...photo(3), ...stat(1)]
      : tier === "mid"
        ? photos.length === 3
          ? [...photo(2), ...stat(1)]
          : [...photo(1), ...stat(2)]
        : [];
  const months = numbers.months;
  const range = months.length
    ? ` · ${Math.min(...months)}월–${Math.max(...months)}월`
    : "";
  const cells = (list: Cell[], start: number) =>
    list.map((cell, i) => (
      <div
        key={i}
        data-cover-piece={cell.kind}
        className="rv min-h-0 min-w-0"
        style={rise(start + i * 70)}
      >
        <CoverCell cell={cell} photoUrl={photoUrl} />
      </div>
    ));

  return (
    <div
      data-cover-tier={tier}
      className="@container -my-1 flex min-h-[520px] flex-1 flex-col gap-1.5"
    >
      {tier === "none" ? (
        line && (
          <div className="rv mt-auto" data-cover-piece="line" style={rise(120)}>
            <LineCard line={line} big />
          </div>
        )
      ) : (
        <div className={`grid min-h-0 flex-1 gap-1.5 ${TOP_GRID[tier]}`}>
          {cells(top, 120)}
        </div>
      )}
      <header className="rv py-3 text-center" style={rise(0)}>
        <h1 className="flex flex-col items-center font-paper-display leading-none">
          <span className="text-[80px] tracking-tight">{year}</span>
          <span className="mt-1 text-[clamp(22px,6.8cqw,30px)] tracking-[0.18em]">
            체크아웃
          </span>
        </h1>
        <p className="mt-1 text-xs font-bold text-paper-soft">
          {who}
          {range}
        </p>
      </header>
      {tier === "none" ? (
        <div className="grid grid-cols-3">
          {stats.map((s, i) => (
            <div
              key={s.unit}
              data-cover-piece="number"
              className="rv flex h-[92px] flex-col justify-end gap-0.5 border-l border-paper-line px-3 py-2.5"
              style={rise(380 + i * 70)}
            >
              <b
                data-morph={`num-${s.unit}`}
                className="font-paper-display text-[28px] leading-none font-normal"
              >
                {s.value}
              </b>
              <span className="text-[11px] text-paper-soft">{s.unit}</span>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`grid gap-1.5 ${bottom.length ? "min-h-0 flex-1 grid-cols-[2fr_1fr] grid-rows-[auto_1fr]" : ""}`}
        >
          {line && (
            <div
              className="rv col-span-2"
              data-cover-piece="line"
              style={rise(380)}
            >
              <LineCard line={line} big={false} />
            </div>
          )}
          {cells(bottom, 450)}
        </div>
      )}
      <ol
        aria-hidden="true"
        data-cover-strip
        className="mt-auto grid grid-cols-11 gap-0.5 pt-1.5"
      >
        {coverStrip(months, faces).map((face, i) => (
          <li
            key={i}
            // 숫자 장의 같은 달 얼굴로 이어진다 (V154)
            data-morph={face ? `face-${i + 1}` : undefined}
            className="rv flex h-7 items-center justify-center"
            style={rise(700 + i * 45, "6px")}
          >
            {face ? (
              <EmotionBlob avatar={face} size={26} className="max-w-full" />
            ) : (
              <span className="size-[7px] rounded-paper-pill border border-paper-line bg-paper-card" />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function First({
  data: {
    person: { first },
  },
}: SceneProps<CheckoutData>) {
  if (!first) return null;
  const words = first.text.split(/(\s+)/);
  const count = words.filter((word) => !/^\s+$/.test(word)).length;
  // 시안: 낱말마다 70ms, 200ms 뒤 시작. 긴 문장은 1.5초 안에 끝나게 간격만 줄인다
  const step = Math.min(70, 1500 / Math.max(1, count));
  const end = 200 + count * step + 200;
  let n = 0;
  return (
    <figure className="my-auto flex flex-col pb-10">
      <p className="rv text-[14.5px] font-bold text-paper-soft">
        올해 첫 글의 첫 줄
      </p>
      <blockquote className="mt-[26px] text-[25px] leading-[1.55] font-semibold tracking-[-0.3px] break-keep [overflow-wrap:anywhere]">
        “
        {words.map((word, i) =>
          /^\s+$/.test(word) ? (
            word
          ) : (
            <span
              key={i}
              className="rv inline-block"
              style={delay(200 + n++ * step)}
            >
              {word}
            </span>
          ),
        )}
        ”
      </blockquote>
      <figcaption className="mt-10">
        <div className="grow mb-3 h-px w-14 bg-paper-ink" style={delay(end)} />
        <p
          className="rv text-sm font-bold text-paper-soft"
          style={delay(end + 250)}
        >
          <span
            className="mr-2 inline-block size-2 rounded-full bg-(--month)"
            style={monthColor(first.month)}
          />
          {first.month}월 · 「{first.title}」
        </p>
      </figcaption>
    </figure>
  );
}

function Count({
  value,
  phase,
  unit,
  after,
  morph,
}: {
  value: number;
  phase: Phase;
  unit: string;
  after: number;
  /** 표지에서 옮겨 오는 숫자(V154). 옮겨 오면 0부터 세지 않고 그 값이다 */
  morph?: string;
}) {
  const arriving = useContext(StoryArrival) && morph !== undefined;
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (phase === "done" || arriving) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const ratio = Math.min(1, Math.max(0, (now - start - after) / 900));
      setCurrent(Math.round(value * (1 - (1 - ratio) ** 3)));
      if (ratio < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, value, after, arriving]);
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">
        {fmt.format(value)}
        {unit}
      </span>
      <span aria-hidden="true">
        <strong
          data-morph={morph}
          className="inline-block font-paper-display text-5xl leading-none tabular-nums"
        >
          {fmt.format(phase === "done" || arriving ? value : current)}
        </strong>
        <span className={arriving ? "rv" : undefined} style={delay(140)}>
          {unit}
        </span>
      </span>
    </span>
  );
}

export function Numbers({
  data: { person, faces },
  phase,
}: SceneProps<CheckoutData>) {
  const {
    numbers: { posts, chars, months, meetings },
    standout: { firsts, comments },
  } = person;
  const cells = Array.from({ length: 11 }, (_, i) => i + 1);
  const missing = cells.filter((month) => !months.includes(month));
  // 표지에서 이어져 들어오면 숫자·얼굴은 이미 놓여 있고, 둘레 글자만 이어서 나타난다 (V154)
  const arriving = useContext(StoryArrival);
  return (
    <div className="space-y-5">
      <div
        className={`${arriving ? "morph-rule" : ""} divide-y divide-paper-line border-y border-paper-line font-bold`}
      >
        {(
          [
            [posts, "편", "회고"],
            [chars, "자", "글자"],
            [months.length, "번 썼어요", `· ${meetings}번 모임 중`],
          ] as const
        ).map(([value, unit, label], i) => (
          <p
            key={unit}
            className={`${arriving && i < 2 ? "" : "rv"} flex flex-wrap items-baseline gap-x-2 py-3`}
            style={delay(i * 140)}
          >
            <Count
              {...{ value, phase, unit }}
              after={80 + i * 140}
              morph={i < 2 ? `num-${unit}` : undefined}
            />
            <span
              className={`${arriving && i < 2 ? "rv" : ""} text-sm text-paper-soft`}
              style={delay(140 + i * 140)}
            >
              {label}
            </span>
          </p>
        ))}
      </div>
      <ol
        aria-label="글을 쓴 달"
        className="grid grid-cols-11 gap-0.5 text-center"
      >
        {cells.map((month) => {
          const avatar = faces?.[month] ?? null;
          const face = getCheckoutFace(
            months.includes(month) ? { avatar } : null,
          );
          return (
            <li
              key={month}
              aria-label={`${month}월 · ${face ? (avatar ? "이달의 얼굴" : "기본 얼굴") : "글 없음"}`}
              className={`${arriving && face ? "" : "rv pop"} min-w-0 text-[11px] font-bold text-paper-soft`}
              style={delay(900 + (month - 1) * 70)}
            >
              <span
                data-morph={face ? `face-${month}` : undefined}
                className="flex h-8 items-center justify-center"
              >
                {face ? (
                  <EmotionBlob avatar={face} size={27} className="max-w-full" />
                ) : (
                  "–"
                )}
              </span>
              <span
                className={arriving && face ? "rv" : undefined}
                style={delay(month * 40)}
              >
                {month}월
              </span>
            </li>
          );
        })}
      </ol>
      {missing.length > 0 && missing.length <= 2 && (
        <p className="rv text-sm font-bold text-paper-soft" style={delay(1870)}>
          {missing.map((month) => `${month}월`).join("·")}{" "}
          {missing.length === 1 ? "한 번 빠졌어요" : "두 번 빠졌어요"}
        </p>
      )}
      {(firsts || comments) && (
        <section
          className="rv border-t border-paper-line pt-3"
          style={delay(2170)}
        >
          <h2 className="text-sm font-bold text-paper-soft">두드러진 숫자</h2>
          <dl className="mt-2 flex gap-6">
            {firsts && (
              <div>
                <dt className="text-xs">그달 첫 회고를 올린 횟수</dt>
                <dd className="font-paper-display text-3xl">
                  {firsts.count}번
                </dd>
              </div>
            )}
            {comments && (
              <div>
                <dt className="text-xs">남긴 댓글</dt>
                <dd className="font-paper-display text-3xl">
                  {comments.count}개
                </dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </div>
  );
}
