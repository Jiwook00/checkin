import { expect, test } from "@playwright/test";

// V149~V152 체크아웃 장 움직임: 사라졌다 다시 나타나지 않고, 끝나기 전에 끊기지 않고, 차례로 나타난다 (#392)
type Frame = { t: number; done: boolean; op: number[] };

async function sample(page: import("@playwright/test").Page, chapter: number) {
  await page.goto(`/dev/checkout-story?profile=many#c=${chapter}`);
  await page.waitForSelector(".story-scene");
  return page.evaluate(
    () =>
      new Promise<Frame[]>((resolve) => {
        const frames: Frame[] = [];
        const t0 = performance.now();
        const tick = () => {
          const scene = [...document.querySelectorAll(".story-scene")].at(-1)!;
          if (scene.querySelector("[data-waiting]")) {
            requestAnimationFrame(tick);
            return;
          }
          const els = [...scene.querySelectorAll(".rv, .fly")];
          frames.push({
            t: performance.now() - t0,
            done: scene.classList.contains("done"),
            op: els.map((e) => Number(getComputedStyle(e).opacity)),
          });
          if (frames.at(-1)!.done || performance.now() - t0 > 8000)
            setTimeout(() => resolve(frames), 200);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

/** 요소마다 나타나기 시작한 시각. 첫 화면에 이미 보이던 요소(표본이 늦게 시작한 경우)는 뺀다 */
function startTimes(frames: Frame[]) {
  const start = new Map<number, number>();
  frames.slice(1).forEach((f) =>
    f.op.forEach((o, k) => {
      if (o > 0.02 && !start.has(k) && frames[0]!.op[k]! <= 0.02)
        start.set(k, f.t);
    }),
  );
  return [...start.values()].sort((a, b) => a - b);
}

test("V149 장 안 요소는 나타난 뒤 다시 사라지지 않고 끝나기 전에 끊기지 않는다", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/dev/checkout-story?profile=many");
  const total = Number(
    (await page
      .getByRole("list", { name: /장 중/ })
      .getAttribute("aria-label"))!.match(/(\d+)장 중/)![1],
  );
  const failures: string[] = [];
  for (let c = 2; c <= total - 1; c++) {
    const frames = await sample(page, c);
    const title = "";
    let decreased = 0;
    for (let i = 1; i < frames.length; i++)
      frames[i]!.op.forEach((o, k) => {
        if (o < frames[i - 1]!.op[k]! - 0.01) decreased++;
      });
    const firstDone = frames.findIndex((f) => f.done);
    const before = frames[Math.max(0, firstDone - 1)]!;
    const cut = before.op.filter((o) => o < 0.95).length;
    if (decreased)
      failures.push(`${c}장 ${title}: 불투명도가 ${decreased}번 줄었다`);
    if (cut)
      failures.push(
        `${c}장 ${title}: 끝나기 직전 ${cut}개가 아직 나타나는 중이었다`,
      );
  }
  expect(failures).toEqual([]);
});

test("V150 첫 문장 낱말은 한꺼번에 뜨지 않고 70ms 간격으로 차례로 나타난다", async ({
  page,
}) => {
  await page.goto("/dev/checkout-story?profile=many#c=3");
  await page.locator("blockquote .rv").first().waitFor({ state: "attached" });
  const delays = await page
    .locator("blockquote .rv")
    .evaluateAll((els) =>
      els.map((el) =>
        parseFloat((el as HTMLElement).style.getPropertyValue("--d")),
      ),
    );
  expect(delays.length).toBeGreaterThan(3);
  for (let i = 1; i < delays.length; i++)
    expect(delays[i]! - delays[i - 1]!).toBeGreaterThanOrEqual(60);
});

test("V151 목록 장은 항목 수가 많아도 차례로 나타난다", async ({ page }) => {
  for (const c of [5, 8, 9, 10]) {
    const frames = await sample(page, c);
    const times = startTimes(frames);
    for (const t of times)
      expect(
        times.filter((u) => u >= t && u < t + 60).length,
        `${c}장`,
      ).toBeLessThanOrEqual(3);
  }
});
