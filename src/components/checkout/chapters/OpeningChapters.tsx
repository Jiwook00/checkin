import { useEffect, useState } from "react";
import {
  coverPieces,
  fitCoverPieces,
  getCheckoutFace,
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
const slots = layout.map(([, , width, height], i) => ({
  width,
  height,
  monthOnly: monthOnly(i),
}));
const fmt = new Intl.NumberFormat("ko-KR");
const delay = (ms: number): CssVars => ({ "--d": `${ms}ms` });
const monthColor = (month: number): CssVars => ({
  "--month": `var(--color-month-${month})`,
  "--month-ink": `var(--color-month-${month}-ink)`,
});

export function Cover({
  data: { person, group, photoUrl },
}: SceneProps<CheckoutData>) {
  const { year, who, numbers, first, words, themes, lines } = person;
  const { months, posts, chars } = numbers;
  const fallback = coverPieces(
    {
      months,
      numbers: [`${posts}편`, `${fmt.format(chars)}자`, `${months.length}번`],
      quotes: [first?.text ?? "", ...lines.map(({ text }) => text)],
      words: words?.list.map(({ word }) => word) ?? [],
      topics: themes.map(({ title }) => title),
      shelves:
        group?.shelves
          .filter(({ items }) => items.some((item) => item.entry.who === who))
          .map(({ title }) => title) ?? [],
    },
    [],
  );
  const pieces = fitCoverPieces(
    person.cover?.length
      ? [...person.cover, ...fallback.filter((piece) => piece.kind === "month")]
      : fallback,
    slots,
  );
  const from = Math.min(...months);
  const to = Math.max(...months);

  return (
    <div className="relative isolate -mx-4 -my-2 min-h-[530px] flex-1">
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
              <div
                className={`flex size-full items-center justify-center overflow-hidden rounded border border-paper-line p-1 text-center font-bold break-words ${piece.kind === "month" ? "bg-(--month) text-(--month-ink) font-paper-display text-xl" : "bg-paper-card text-sm"} ${piece.kind === "photo" ? "p-0" : ""}`}
                style={
                  {
                    ...(piece.kind === "month" ? monthColor(piece.month) : {}),
                    rotate: `${angle}deg`,
                  } as CssVars
                }
              >
                {piece.kind === "photo" ? (
                  <img
                    src={photoUrl(piece.src)}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : piece.kind === "month" ? (
                  `${piece.month}월`
                ) : (
                  <span className="line-clamp-3">{piece.text}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <header
        className="rv absolute top-[47%] left-[19%] w-[62%] border-y border-paper-line bg-paper-bg px-1 py-3 text-center"
        style={delay(580)}
      >
        <h1 className="text-[clamp(26px,8vw,39px)] leading-none font-black tracking-tight">
          {year} 체크아웃
        </h1>
        <p className="mt-2 text-xs font-bold text-paper-soft">
          {who} · {from}월–{to}월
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
  return (
    <figure className="my-auto space-y-5 pb-10">
      <p className="rv text-sm font-bold text-paper-soft">올해 첫 글의 첫 줄</p>
      <blockquote className="text-[clamp(27px,8vw,40px)] leading-snug font-black break-words break-keep">
        “
        {first.text.split(/(\s+)/).map((word, i) =>
          /^\s+$/.test(word) ? (
            word
          ) : (
            <span
              key={i}
              className="rv"
              style={delay(80 + Math.min(i * 22, 680))}
            >
              {word}
            </span>
          ),
        )}
        ”
      </blockquote>
      <figcaption
        className="rv border-t border-paper-line pt-3 text-sm font-bold text-paper-soft"
        style={delay(720)}
      >
        <span
          className="mr-2 inline-block size-2 rounded-full bg-(--month)"
          style={monthColor(first.month)}
        />
        {first.month}월 · 「{first.title}」
      </figcaption>
    </figure>
  );
}

function Count({
  value,
  phase,
  unit,
}: {
  value: number;
  phase: Phase;
  unit: string;
}) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (phase === "done") return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const ratio = Math.min(1, (now - start) / 640);
      setCurrent(Math.round(value * (1 - (1 - ratio) ** 3)));
      if (ratio < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, value]);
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
  data: { person, articles },
  phase,
}: SceneProps<CheckoutData>) {
  const {
    numbers: { posts, chars, months, meetings },
    standout: { firsts, comments },
  } = person;
  const cells = Array.from({ length: 11 }, (_, i) => i + 1);
  const missing = cells.filter((month) => !months.includes(month));
  const ownPosts = new Map(
    articles
      .filter((article) => article.member_id === person.memberId)
      .map((article) => [article.session, article]),
  );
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
            style={delay(i * 90)}
          >
            <Count {...{ value, phase, unit }} />
            <span className="text-sm text-paper-soft">{label}</span>
          </p>
        ))}
      </div>
      <ol
        aria-label="글을 쓴 달"
        className="grid grid-cols-11 gap-0.5 text-center"
      >
        {cells.map((month) => {
          const session = `${person.year}-${String(month).padStart(2, "0")}`;
          const post = ownPosts.get(session);
          const face = getCheckoutFace(
            months.includes(month) ? { avatar: post?.avatar ?? null } : null,
          );
          return (
            <li
              key={month}
              aria-label={`${month}월 · ${face ? (post?.avatar ? "이달의 얼굴" : "기본 얼굴") : "글 없음"}`}
              className="rv min-w-0 text-[11px] font-bold text-paper-soft"
              style={delay(430 + month * 55)}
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
        <p className="rv text-sm font-bold text-paper-soft" style={delay(920)}>
          {missing.map((month) => `${month}월`).join("·")}{" "}
          {missing.length === 1 ? "한 번 빠졌어요" : "두 번 빠졌어요"}
        </p>
      )}
      {(firsts || comments) && (
        <section
          className="rv border-t border-paper-line pt-3"
          style={delay(960)}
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
