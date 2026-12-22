import { useEffect, useState } from "react";
import {
  coverPieces,
  fitCoverPieces,
  getCheckoutFace,
  type CoverPiece,
} from "../../../lib/checkout-cover";
import type { Phase, SceneProps } from "../../../lib/checkout-story";
import EmotionBlob from "../../EmotionBlob";
import type { CssVars } from "../../record/cssVars";
import type { CheckoutData } from "../checkout-chapters";

const layout = [
  [14, 18, 150, 118, -3],
  [176, 10, 96, 84, 2.5],
  [282, 24, 96, 124, -2],
  [160, 104, 118, 66, 1.5],
  [22, 146, 112, 120, 2],
  [146, 182, 126, 82, -1.5],
  [286, 160, 92, 76, 3],
  [278, 246, 100, 62, -2],
  [10, 272, 124, 42, -1],
  [150, 272, 110, 38, 2],
  [2, 350, 64, 56, -4],
  [324, 392, 60, 52, 3],
  [16, 484, 130, 104, 2],
  [158, 482, 106, 70, -2],
  [274, 474, 106, 124, 1.5],
  [22, 600, 104, 118, -2],
  [138, 566, 134, 100, 1],
  [282, 612, 96, 72, -3],
  [8, 726, 140, 90, 1],
  [152, 684, 112, 62, -1],
  [160, 756, 118, 70, 2.5],
  [284, 694, 100, 120, -1.5],
] as const;

const monthOnly = (i: number) => i === 10 || i === 11;
const slots = layout.map(([, y, width, height], i) => ({
  width,
  height,
  y: y + height / 2,
  monthOnly: monthOnly(i),
}));
const fmt = new Intl.NumberFormat("ko-KR");
const delay = (ms: number): CssVars => ({ "--d": `${ms}ms` });
const monthColor = (month: number): CssVars => ({
  "--month": `var(--color-month-${month})`,
  "--month-ink": `var(--color-month-${month}-ink)`,
});

const tile =
  "@container flex size-full overflow-hidden rounded border p-2 break-words";
const quiet = "border-paper-line bg-paper-card";

// 자리 높이에 들어가는 줄 수만큼만 보여 줘서 글줄이 반쯤 잘리지 않게 한다.
const clamp = (height: number, line: number, top: number): CssVars => ({
  "--lines": String(Math.max(1, Math.floor((height - top - 10) / line))),
});

function CoverTile({
  piece,
  photoUrl,
  height,
}: {
  piece: CoverPiece;
  photoUrl: (path: string) => string;
  height: number;
}) {
  switch (piece.kind) {
    case "photo":
      return (
        <div className={`${tile} border-0 p-0`}>
          <img
            src={photoUrl(piece.src)}
            alt=""
            className="size-full object-cover"
          />
        </div>
      );
    case "month":
      return (
        <div
          className={`${tile} items-end border-0 bg-(--month) text-(--month-ink)`}
          style={monthColor(piece.month)}
        >
          <span className="font-paper-display text-[clamp(22px,42cqmin,54px)] leading-none">
            {piece.month}
            <small className="ml-0.5 text-[11px] opacity-85">월</small>
          </span>
        </div>
      );
    case "number": {
      const [, figure = piece.text, unit = ""] =
        piece.text.match(/^([\d,.]+)(.*)$/) ?? [];
      return (
        <div className={`${tile} ${quiet} items-end gap-1 pb-1.5`}>
          <b className="font-paper-display text-[min(clamp(22px,34cqmin,60px),19cqw)] leading-[0.95] font-normal">
            {figure}
          </b>
          <span className="pb-0.5 text-[11px] text-paper-soft">
            {piece.label ?? unit}
          </span>
        </div>
      );
    }
    case "word":
      return (
        <div
          className={`${tile} ${quiet} items-center justify-center text-center font-paper-display text-[clamp(14px,20cqmin,30px)] whitespace-nowrap`}
        >
          {piece.text}
        </div>
      );
    case "topic":
      return (
        <div
          className={`${tile} relative items-end border-paper-ink bg-paper-ink px-2.5 text-[clamp(12px,14cqmin,16px)] leading-tight font-semibold text-paper-card`}
        >
          <span className="absolute top-2 left-2.5 text-[10px] font-normal opacity-60">
            주제
          </span>
          <span className="line-clamp-(--lines)" style={clamp(height, 19, 22)}>
            {piece.text}
          </span>
        </div>
      );
    case "quote":
      return (
        <div
          className={`${tile} ${quiet} relative items-start pt-5 text-[clamp(11px,11.5cqmin,15px)] leading-snug`}
        >
          {piece.month ? (
            <i
              className="absolute top-2 right-2 size-[7px] rounded-[2px] bg-(--month)"
              style={monthColor(piece.month)}
            />
          ) : null}
          <span className="line-clamp-(--lines)" style={clamp(height, 17, 20)}>
            {piece.text}
          </span>
        </div>
      );
    default:
      return (
        <div
          className={`${tile} ${quiet} relative flex-col justify-end pt-5 text-[clamp(12px,15cqmin,17px)] leading-tight font-bold`}
        >
          <span className="absolute top-2 left-2.5 text-[10px] font-normal text-paper-soft">
            {piece.label ?? (piece.kind === "story" ? "이어진 이야기" : "서랍")}
          </span>
          <span className="line-clamp-(--lines)" style={clamp(height, 19, 22)}>
            {piece.text}
          </span>
        </div>
      );
  }
}

export function Cover({
  data: { person, shelves, photoUrl },
}: SceneProps<CheckoutData>) {
  const { year, who, numbers, first, words, themes, lines, stories } = person;
  const { months, posts, chars, meetings } = numbers;
  const photos = (person.cover ?? []).flatMap((piece) =>
    piece.kind === "photo"
      ? [{ src: piece.src, size: piece.size === "small" ? "small" : "use" }]
      : [],
  ) as { src: string; size: "use" | "small" }[];
  const monthOf = new Map(lines.map(({ month, text }) => [text, month]));
  const comments = person.standout.comments?.count;
  const built = coverPieces(
    {
      months,
      numbers: !posts
        ? []
        : [
            `${posts}편`,
            `${fmt.format(chars)}자`,
            { text: `${meetings}번`, label: "번 모임" },
            ...(comments ? [{ text: `${comments}댓글`, label: "댓글" }] : []),
          ],
      quotes: [first, ...lines].flatMap((line) =>
        line
          ? [{ text: line.text, month: monthOf.get(line.text) ?? line.month }]
          : [],
      ),
      words: words?.list.map(({ word }) => word) ?? [],
      topics: themes.map(({ title }) => title),
      stories: stories.map(({ title }) => title),
      shelves: shelves.flatMap((shelf) =>
        shelf.items
          .filter(({ entry }) => entry.who === who)
          .map(({ name }) => ({ text: name, label: shelf.title })),
      ),
    },
    photos,
  );
  const pieces = fitCoverPieces(built, slots);
  const range = months.length
    ? ` · ${Math.min(...months)}월–${Math.max(...months)}월`
    : "";

  return (
    <div className="@container relative isolate -mx-4 -my-2 min-h-[530px] flex-1">
      <div aria-hidden="true">
        {layout.map(([x, y, width, height, angle], i) => {
          const piece = pieces[i];
          if (!piece) return null;
          return (
            <div
              key={i}
              data-cover-flank={monthOnly(i) || undefined}
              data-cover-piece={piece.kind}
              className="rv absolute"
              style={
                {
                  ...delay(((i * 7) % 22) * 34),
                  "--from": "-10px",
                  left: `${x / 3.9}%`,
                  top: `${y / 8.44}%`,
                  width: `${width / 3.9}%`,
                  height: `${height / 8.44}%`,
                } as CssVars
              }
            >
              <div className="size-full" style={{ rotate: `${angle}deg` }}>
                <CoverTile piece={piece} photoUrl={photoUrl} height={height} />
              </div>
            </div>
          );
        })}
      </div>
      <header
        className="rv pointer-events-none absolute inset-x-0 top-[38.6%] z-10 flex h-[17.8%] flex-col items-center justify-center text-center"
        style={delay(580)}
      >
        <h1 className="flex flex-col items-center font-paper-display leading-none">
          <span className="text-[24cqw] tracking-tight">{year}</span>
          <span className="mt-1 text-[clamp(22px,6.8cqw,30px)] tracking-[0.18em]">
            체크아웃
          </span>
        </h1>
        <p className="mt-1 text-xs font-bold text-paper-soft">
          {who}
          {range}
        </p>
      </header>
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
}: {
  value: number;
  phase: Phase;
  unit: string;
  after: number;
}) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (phase === "done") return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const ratio = Math.min(1, Math.max(0, (now - start - after) / 900));
      setCurrent(Math.round(value * (1 - (1 - ratio) ** 3)));
      if (ratio < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, value, after]);
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">
        {fmt.format(value)}
        {unit}
      </span>
      <span aria-hidden="true">
        <strong className="font-paper-display text-5xl leading-none tabular-nums">
          {fmt.format(phase === "done" ? value : current)}
        </strong>
        {unit}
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
  return (
    <div className="space-y-5">
      <div className="divide-y divide-paper-line border-y border-paper-line font-bold">
        {(
          [
            [posts, "편", "회고"],
            [chars, "자", "글자"],
            [months.length, "번 썼어요", `· ${meetings}번 모임 중`],
          ] as const
        ).map(([value, unit, label], i) => (
          <p
            key={unit}
            className="rv flex flex-wrap items-baseline gap-x-2 py-3"
            style={delay(i * 140)}
          >
            <Count {...{ value, phase, unit }} after={80 + i * 140} />
            <span className="text-sm text-paper-soft">{label}</span>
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
              className="rv pop min-w-0 text-[11px] font-bold text-paper-soft"
              style={delay(900 + (month - 1) * 70)}
            >
              <span className="flex h-8 items-center justify-center">
                {face ? (
                  <EmotionBlob avatar={face} size={27} className="max-w-full" />
                ) : (
                  "–"
                )}
              </span>
              <span>{month}월</span>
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
