// 장 잇기 전환 (V154). 나가는 장과 들어오는 장에서 `data-morph` 값이 같은 요소를 짝으로 보고,
// 들어오는 쪽 요소를 나가는 쪽 자리에서 제자리로 옮긴다(FLIP). 짝이 없는 나가는 요소는 위에서부터 차례로 빠진다.
// View Transitions API는 카카오톡 인앱(iOS 18 미만 WKWebView)에서 없을 수 있어, 모든 브라우저에서 같은 모습이 나오게 WAAPI만 쓴다.

const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";
export const MOVE_MS = 520;
const LEAVE_MS = 300;
const LEAVE_STEP = 30;
const LEAVE_LAST = 260;

export function runMorph(from: Element, to: Element): Animation[] {
  const targets = new Map(
    [...to.querySelectorAll<HTMLElement>("[data-morph]")].map((el) => [
      el.dataset.morph,
      el,
    ]),
  );
  const matched = new Set<Element>();
  const animations: Animation[] = [];
  for (const source of from.querySelectorAll<HTMLElement>("[data-morph]")) {
    const target = targets.get(source.dataset.morph);
    if (!target) continue;
    const s = source.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    if (!t.height) continue;
    matched.add(source);
    source.style.visibility = "hidden";
    animations.push(
      target.animate(
        [
          {
            transformOrigin: "0 0",
            transform: `translate(${s.left - t.left}px, ${s.top - t.top}px) scale(${s.height / t.height})`,
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        { duration: MOVE_MS, easing: EASE, fill: "backwards" },
      ),
    );
  }
  const leaving = [...from.querySelectorAll<HTMLElement>(".rv")]
    .filter((el) => !matched.has(el))
    .map((el) => ({ el, top: el.getBoundingClientRect().top }))
    .sort((a, b) => a.top - b.top);
  leaving.forEach(({ el }, i) =>
    animations.push(
      el.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "translateY(-12px) scale(0.97)" },
        ],
        {
          duration: LEAVE_MS,
          delay: Math.min(i * LEAVE_STEP, LEAVE_LAST),
          easing: "cubic-bezier(0.4, 0, 1, 1)",
          fill: "both",
        },
      ),
    ),
  );
  return animations;
}
