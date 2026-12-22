import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
} from "react";
import {
  MEMBERS_ID,
  SEEN_KEY,
  SLIDE_MS,
  MORPH_MS,
  StoryArrival,
  SWIPE_PX,
  SUMMARY_ID,
  chapterHash,
  openingIndex,
  skipIndex,
  storyReducer,
  swipeIntent,
  tapZone,
  type ChapterDef,
} from "../../lib/checkout-story";
import { fontsFor } from "../../lib/checkout-fonts";
import { runMorph } from "./morph";
import EmptyState from "../paper/EmptyState";
import "./story.css";

// 장 안의 조작(시간 칸 드래그, 버튼, 링크)에서 시작한 손짓·탭은 장 넘김으로 보지 않는다
const IGNORE = "[data-gesture-ignore],button,a,input,textarea,select";
const OVERLAP_SCROLL_IDLE_MS = 160;

const prefersReduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const within = (t: EventTarget | null, selector: string) =>
  t instanceof Element && t.closest(selector) !== null;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * 탭해서 넘기는 개인 체크아웃의 틀. `chapters`는 `pickChapters`로 이 사람에게 있는 장만 추린 목록이다.
 * 데이터 읽기·로그인은 부르는 쪽이 맡는다.
 */
type StoryProps<D> = {
  chapters: ChapterDef<D>[];
  data: D;
  /** false면 요약부터 다시 열기를 쓰지도 남기지도 않는다(남의 체크아웃, V142) */
  remember?: boolean;
  /** 장 아래에 붙는 줄 (남의 체크아웃의 "내 것으로" 칩) */
  footer?: ReactNode;
};

export default function CheckoutStory<D>(props: StoryProps<D>) {
  return props.chapters.length === 0 ? (
    <EmptyState kind="empty" title="아직 보여 줄 장이 없어요" />
  ) : (
    <Story {...props} />
  );
}

function Story<D>({ chapters, data, remember = true, footer }: StoryProps<D>) {
  const [opening] = useState(() =>
    openingIndex(
      chapters,
      location.hash,
      remember && localStorage.getItem(SEEN_KEY) === "1",
    ),
  );
  const [state, dispatch] = useReducer(storyReducer, undefined, () => {
    const reduced = prefersReduced();
    return {
      index: opening.index,
      phase: reduced ? ("done" as const) : ("play" as const),
      dir: 0 as const,
      from: null,
      count: chapters.length,
      reduced,
    };
  });
  const stage = useRef<HTMLDivElement>(null);
  const lastOverlapScroll = useRef<{ scene: EventTarget; at: number }>(null);
  // 글꼴이 준비된 장 번호. 움직이는 장은 글꼴이 받아진 뒤에 시작한다 (V150)
  const [readyAt, setReadyAt] = useState<number>();
  const waiting = state.phase === "play" && readyAt !== state.index;
  const gesture = useRef({
    startX: 0,
    startY: 0,
    tracking: false,
    dragged: false,
  });
  const chapter = chapters[state.index] ?? chapters[0]!;
  const overlap = chapter.id === "overlap";
  const summaryAt = skipIndex(chapters);
  const onSummary = chapter.id === SUMMARY_ID;
  const membersAt = chapters.findIndex((c) => c.id === MEMBERS_ID);

  // 지금 장 번호를 해시에 덮어쓴다. 장마다 기록을 쌓지 않는다
  useEffect(() => {
    history.replaceState(
      history.state,
      "",
      `${location.pathname}${location.search}${chapterHash(state.index)}`,
    );
  }, [state.index]);

  useEffect(() => {
    if (onSummary && remember) localStorage.setItem(SEEN_KEY, "1");
  }, [onSummary, remember]);

  useEffect(() => {
    if (!waiting) return;
    let live = true;
    const text = stage.current?.textContent ?? "";
    void fontsFor(text).then(() => {
      if (live) setReadyAt(state.index);
    });
    return () => {
      live = false;
    };
  }, [waiting, state.index]);

  // 끝나는 시각은 장이 정한 값과 장 안 움직임이 실제로 끝나는 시각 중 늦은 쪽이다. 남은 요소가 한꺼번에 뜨지 않게 (V149)
  useEffect(() => {
    if (state.phase !== "play" || waiting) return;
    const rest = Math.max(
      0,
      ...(stage.current?.getAnimations?.({ subtree: true }) ?? []).map((a) => {
        const end = a.effect?.getComputedTiming().endTime;
        return typeof end === "number" && Number.isFinite(end)
          ? end - Number(a.currentTime ?? 0)
          : 0;
      }),
    );
    const t = setTimeout(
      () => dispatch({ type: "finish" }),
      Math.max(chapter.duration, rest + 60),
    );
    return () => clearTimeout(t);
  }, [state.index, state.phase, waiting, chapter.duration]);

  const leaving = state.from === null ? null : chapters[state.from];
  // 표지 → 숫자 장처럼 이어지는 장이면 미끄러지지 않고 짝 요소를 옮긴다 (V154). 뒤로 가기·움직임 줄이기는 그대로
  const morph =
    state.dir === 1 &&
    leaving !== null &&
    leaving?.morphTo === chapter.id &&
    state.from === state.index - 1;

  useEffect(() => {
    if (state.from === null || morph) return;
    const t = setTimeout(() => dispatch({ type: "settle" }), SLIDE_MS);
    return () => clearTimeout(t);
  }, [state.from, morph]);

  // 들어오는 장이 글꼴을 기다린 뒤 그려지면 옮기기 시작한다. 탭으로 끝 상태가 되면 바로 끝낸다
  const morphing = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    if (!morph || waiting || state.phase !== "play") return;
    const from = stage.current?.querySelector(".story-morph-out");
    const to = stage.current?.querySelector(".story-morph-in");
    morphing.current = from && to ? runMorph(from, to) : [];
    const t = setTimeout(() => dispatch({ type: "settle" }), MORPH_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 장이 바뀌거나 글꼴이 준비될 때 한 번
  }, [morph, waiting, state.index]);
  useEffect(() => {
    if (!morph || state.phase !== "done") return;
    for (const a of morphing.current) a.finish();
    morphing.current = [];
    dispatch({ type: "settle" });
  }, [morph, state.phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (within(e.target, "input,textarea,select")) return;
      if (e.key === "ArrowRight") dispatch({ type: "next" });
      if (e.key === "ArrowLeft") dispatch({ type: "prev" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    gesture.current = {
      startX: e.clientX - r.left,
      startY: e.clientY,
      tracking: !within(e.target, IGNORE),
      dragged: false,
    };
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g.tracking) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - r.left - g.startX;
    const dy = e.clientY - g.startY;
    // 가장자리에서 시작하거나 세로로 그은 손짓도 뒤따르는 click을 탭으로 보지 않는다.
    g.dragged = Math.max(Math.abs(dx), Math.abs(dy)) > SWIPE_PX;
    const intent = swipeIntent({ startX: g.startX, dx, dy, width: r.width });
    if (!intent) return;
    dispatch({ type: intent === "next" ? "advance" : "prev" });
  };
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gesture.current.dragged) {
      gesture.current.dragged = false;
      return;
    }
    if (within(e.target, IGNORE)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const type = tapZone(e.clientX - r.left, r.width);
    if (overlap) {
      const scene = e.currentTarget.querySelector(
        ".story-scene:not([aria-hidden])",
      );
      const scroll = lastOverlapScroll.current;
      if (
        scroll?.scene === scene &&
        performance.now() - scroll.at < OVERLAP_SCROLL_IDLE_MS
      )
        return;
      if (
        type === "next" &&
        state.phase === "done" &&
        scene &&
        scene.scrollHeight - scene.scrollTop - scene.clientHeight > 1
      )
        return;
    }
    dispatch({ type });
  };
  // 키보드로 장을 여는 사람을 위한 같은 조작. 스테이지에 초점이 있을 때 Enter·Space는 다음 장이다
  const stageKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      dispatch({ type: "next" });
    }
  };

  const dirName = state.dir === -1 ? "prev" : "next";

  return (
    <main className="mx-auto flex h-svh max-w-[480px] flex-col bg-paper-bg pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-paper-ink">
      <header className="flex shrink-0 items-center gap-2 px-4 pt-2">
        <ol
          aria-label={`${chapters.length}장 중 ${state.index + 1}장`}
          className="flex flex-1 gap-1"
        >
          {chapters.map((c, i) => (
            <li
              key={c.id}
              aria-hidden="true"
              className={`h-[3px] flex-1 rounded-paper-pill ${i <= state.index ? "bg-paper-ink" : "bg-paper-line"}`}
            />
          ))}
        </ol>
        {membersAt !== -1 && state.index !== membersAt && (
          <button
            type="button"
            onClick={() => dispatch({ type: "goto", index: membersAt })}
            className="h-11 shrink-0 px-2 text-sm font-bold text-paper-soft"
          >
            멤버
          </button>
        )}
        {state.index < summaryAt && (
          <button
            type="button"
            onClick={() => dispatch({ type: "goto", index: summaryAt })}
            className="h-11 shrink-0 px-2 text-sm font-bold text-paper-soft"
          >
            건너뛰기
          </button>
        )}
      </header>

      <div
        ref={stage}
        tabIndex={0}
        role="group"
        aria-roledescription="장"
        aria-label={chapter.title}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={() => {
          if (overlap) gesture.current.dragged = true;
        }}
        onScrollCapture={(e) => {
          if (overlap && !within(e.target, "[aria-hidden=true]"))
            lastOverlapScroll.current = {
              scene: e.target,
              at: performance.now(),
            };
        }}
        onClick={click}
        onKeyDown={stageKey}
        className="relative min-h-0 flex-1 touch-pan-y overflow-hidden outline-none select-none"
      >
        {leaving && (
          <Page
            key={leaving.id + "-out"}
            def={leaving}
            data={data}
            index={state.from!}
            phase="done"
            className={`${morph ? "story-morph-out" : `story-out-${dirName}`} pointer-events-none`}
            hidden
          />
        )}
        <Page
          key={chapter.id}
          def={chapter}
          data={data}
          index={state.index}
          phase={state.phase}
          waiting={waiting}
          arriving={morph}
          className={morph ? "" : state.dir === 0 ? "" : `story-in-${dirName}`}
        />
      </div>

      {footer && (
        <div className="flex shrink-0 justify-start px-4 pb-3">{footer}</div>
      )}
      {onSummary && (
        <div className="flex shrink-0 justify-center pb-3">
          <button
            type="button"
            onClick={() => dispatch({ type: "goto", index: 0 })}
            className="h-11 rounded-paper-pill border border-paper-ink px-5 text-sm font-bold"
          >
            처음부터 다시 보기
          </button>
        </div>
      )}
    </main>
  );
}

function Page<D>({
  def,
  data,
  index,
  phase,
  className,
  hidden,
  waiting,
  arriving = false,
}: {
  def: ChapterDef<D>;
  data: D;
  index: number;
  phase: "play" | "done";
  className: string;
  hidden?: boolean;
  waiting?: boolean;
  arriving?: boolean;
}) {
  // 잇기 전환으로 들어온 장인지는 장이 떠 있는 동안 바뀌지 않는다. 전환이 끝나(settle) arriving이 false가 돼도
  // 그대로 두어야 숫자 장이 가로 전환이나 등장 움직임을 처음부터 다시 돌리지 않는다 (V154, 1.12.0 버그)
  const [arrived] = useState(arriving);
  return (
    <section
      aria-hidden={hidden || undefined}
      className={`story-scene ${phase} absolute inset-0 flex flex-col overflow-x-hidden overflow-y-auto bg-paper-bg px-5 py-4 ${def.id === "overlap" ? "overscroll-y-contain" : ""} ${arrived ? "story-morph-in" : className}`}
    >
      {!def.bare && (
        <p className="mb-4 text-[15px] font-bold text-paper-soft">
          <span className="mr-2 text-paper-ink">{pad(index + 1)}</span>
          {def.title}
        </p>
      )}
      {/* 글꼴을 기다리는 동안은 숨기고, 준비되면 장을 새로 그려 움직임이 그때부터 시작한다 */}
      <div
        data-waiting={waiting || undefined}
        className={waiting ? "contents invisible" : "contents"}
      >
        <StoryArrival.Provider value={arrived}>
          <def.Scene key={waiting ? "wait" : "go"} data={data} phase={phase} />
        </StoryArrival.Provider>
      </div>
    </section>
  );
}
