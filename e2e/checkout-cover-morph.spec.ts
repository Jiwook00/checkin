import { expect, test } from "./screen";
import type { Page } from "@playwright/test";

// V154 표지에서 숫자 장으로 넘어갈 때 숫자와 얼굴 줄이 자리를 옮겨 이어진다 (#395 후속)
const open = async (page: Page, profile = "many") => {
  await page.goto(`/dev/checkout-story?profile=${profile}`);
  await expect(page.locator("[data-cover-tier]")).toBeVisible();
  // 표지 움직임이 끝날 때까지
  await expect(page.locator(".story-scene.done [data-cover-tier]")).toBeVisible(
    {
      timeout: 5000,
    },
  );
};
const out = (page: Page) => page.locator(".story-morph-out");
const arriving = (page: Page, key: string) =>
  page.locator(`.story-morph-in [data-morph="${key}"]`);
const moving = (page: Page, key: string) =>
  page
    .locator(`.story-scene:not([aria-hidden]) [data-morph="${key}"]`)
    .evaluate(
      (el) =>
        el.getAnimations().filter((a) => a.playState === "running").length,
    );

for (const profile of ["many", "few", "no-photo"]) {
  test(`V154 짝이 있는 숫자·얼굴은 옮겨 가고 나머지는 빠진다 (${profile})`, async ({
    page,
  }) => {
    await open(page, profile);
    await page.keyboard.press("ArrowRight");
    await expect(out(page)).toHaveCount(1);
    // 들어오는 장의 글꼴이 준비되면 숫자 장의 같은 요소가 표지 자리에서 움직인다
    await expect.poll(() => moving(page, "num-편")).toBeGreaterThan(0);
    expect(await moving(page, "face-6")).toBeGreaterThan(0);
    await expect(
      page.locator('.story-morph-out [data-morph="face-6"]'),
    ).toBeHidden();
    // 옮겨 온 숫자는 0부터 세지 않고 그 값이다
    await expect(arriving(page, "num-편")).toHaveText(
      profile === "many" ? "12" : "2",
    );
    // 짝이 없는 표지 요소(제목)도 움직이며 빠진다
    expect(
      await out(page)
        .locator("header")
        .evaluate((el) => el.getAnimations().length),
    ).toBeGreaterThan(0);
    // 0.9초 안에 표지가 걷힌다
    await expect(out(page)).toHaveCount(0, { timeout: 1200 });
    await expect(
      page.getByRole("list", { name: "글을 쓴 달" }).getByRole("listitem"),
    ).toHaveCount(11);
  });
}

test("V154 옮기는 중에 탭하면 바로 끝 상태다", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => moving(page, "num-편")).toBeGreaterThan(0);
  await page.keyboard.press("ArrowRight");
  await expect(out(page)).toHaveCount(0, { timeout: 150 });
  expect(await moving(page, "num-편")).toBe(0);
  await expect(page.locator(".story-scene.done")).toHaveCount(1);
});

test("V154 뒤로 가기와 움직임 줄이기에서는 옮기지 않는다", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expect(out(page)).toHaveCount(0, { timeout: 1500 });
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".story-in-prev")).toHaveCount(1);
  await expect(out(page)).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("[data-cover-tier]")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("번 썼어요").first()).toBeVisible();
  await expect(out(page)).toHaveCount(0);
});

// 전환이 끝난 뒤 숫자 장이 다시 그려지지 않는다 (운영 1.12.0 버그). CPU를 4배 느리게 해 폰과 비슷하게 본다
test("V154 옮겨 온 뒤 숫자 장은 다시 그려지지 않고 등장은 한 번만 돈다", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await open(page);
  await page.evaluate(() => {
    const w = window as unknown as {
      starts: Map<Element, number>;
      frames: { text: string; face: number; label: number }[];
    };
    w.starts = new Map();
    document.addEventListener("animationstart", (e) => {
      if (e.animationName !== "story-fade") return;
      const el = e.target as Element;
      w.starts.set(el, (w.starts.get(el) ?? 0) + 1);
    });
    w.frames = [];
  });
  await page.keyboard.press("ArrowRight");
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const w = window as unknown as {
          frames: { text: string; face: number; label: number }[];
        };
        const t0 = performance.now();
        const tick = () => {
          const scene = document.querySelector(
            ".story-scene:not([aria-hidden])",
          );
          const num = scene?.querySelector('[data-morph="num-편"]');
          const face = scene?.querySelector('[data-morph="face-6"]');
          const label = scene?.querySelector('[aria-label="1월 · 기본 얼굴"]');
          if (num && face && label)
            w.frames.push({
              text: num.textContent ?? "",
              face: Number(getComputedStyle(face.closest("li")!).opacity),
              label: Number(getComputedStyle(face).opacity),
            });
          if (performance.now() - t0 < 4000) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      }),
  );
  const { frames, twice } = await page.evaluate(() => {
    const w = window as unknown as {
      starts: Map<Element, number>;
      frames: { text: string; face: number; label: number }[];
    };
    return {
      frames: w.frames,
      twice: [...w.starts.values()].filter((n) => n > 1).length,
    };
  });
  expect(frames.length).toBeGreaterThan(10);
  // 옮겨 온 숫자는 처음부터 끝까지 그 값이고, 얼굴은 한 번 보인 뒤 다시 숨지 않는다
  expect(new Set(frames.map((f) => f.text))).toEqual(new Set(["12"]));
  const shown = frames.findIndex((f) => f.face > 0.99 && f.label > 0.99);
  expect(shown).toBeGreaterThanOrEqual(0);
  expect(
    frames.slice(shown).filter((f) => f.face < 0.99 || f.label < 0.99),
  ).toEqual([]);
  // 숫자 장 요소의 등장 움직임은 한 번만 시작한다
  expect(twice).toBe(0);
});
