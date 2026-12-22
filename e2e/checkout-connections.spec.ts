import { expect, test } from "./screen";

test.use({ reducedMotion: "reduce" });

const path = "/dev/checkout-story?connections=";

test("V120 서랍은 세 항목부터 보이며 사진 없는 칸에 이름을 놓는다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(path + "many#c=5");
  await expect(page.getByRole("group", { name: "나의 서랍" })).toBeVisible();
  await expect(
    page.getByText("종이 서가", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("도자기 컵")).toHaveCount(0);
  await checkScreen("drawer-many");
  await page.goto(path + "few#c=5");
  await expect(
    page.getByRole("group", { name: "공통 질문의 내 답" }),
  ).toBeVisible();
});

test("V121 V122 내 답이 있는 질문만 두 장에 두고 다른 사람의 답보다 내 답을 먼저 보인다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(path + "many#c=6");
  await expect(page.getByText("어떤 순간에 쉬어 갔나요?")).toBeVisible();
  await expect(page.getByText("어떤 물건을 샀나요?")).toHaveCount(0);
  await expect(page.getByText("동네를 한 바퀴 걸었어요.")).toHaveCount(0);
  await checkScreen("questions-many");
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("group", { name: "같은 질문, 다른 사람의 답" }),
  ).toBeVisible();
  await expect(page.locator("strong").first()).toHaveText(
    "창가에서 차를 마셨어요.",
  );
  await expect(page.getByText("동네를 한 바퀴 걸었어요.")).toBeVisible();
  await expect(page.getByText("어떤 물건을 샀나요?")).toHaveCount(0);
  await expect(page.getByText(/공유 이미지에는 넣지 않아요/)).toBeVisible();
  await checkScreen("answers-many");
  await page.goto(path + "few#c=5");
  await expect(page.getByText("창가에서 차를 마셨어요.")).toBeVisible();
  await checkScreen("questions-few");
  await page.keyboard.press("ArrowRight");
  await checkScreen("answers-few");
  await page.goto(path + "none#c=5");
  await expect(page.getByRole("group", { name: "한 장 요약" })).toBeVisible();
});

test("V155 V156 겹친 사람을 주제별로 한 명도 빠짐없이 읽는다", async ({
  page,
  checkScreen,
}) => {
  const overlap = page.getByRole("group", { name: "나와 겹친 사람" });
  for (const { mode, chapter, themes, names } of [
    { mode: "many", chapter: 8, themes: 7, names: 21 },
    { mode: "few", chapter: 7, themes: 4, names: 12 },
  ]) {
    await page.goto(path + mode + "#c=" + chapter);
    await expect(overlap.getByRole("heading", { level: 2 })).toHaveCount(
      themes,
    );
    await expect(overlap.getByRole("listitem")).toHaveCount(names);
    await expect(overlap.getByText(/^외 \d+명$/)).toHaveCount(0);
    await expect(
      overlap.getByText(/공유 이미지에는 넣지 않아요/),
    ).toBeVisible();
    await checkScreen("overlap-" + mode);
  }
  await expect(overlap.getByRole("heading", { level: 2 })).toHaveText([
    "낯선 동네",
    "도시 산책",
    "저녁의 식탁",
    "집에서 보내는 시간",
  ]);
  await expect(
    overlap.getByRole("list").first().getByRole("listitem"),
  ).toHaveText(["가람", "나래"]);
});

test("V124 V125 겹친 사람이 한 명이면 함께 답한 두 답을 잇는다", async ({
  page,
}) => {
  await page.goto(path + "single#c=7");
  const overlap = page.getByRole("group", { name: "나와 겹친 사람" });
  await expect(overlap.getByRole("heading")).toHaveText([
    "일상의 속도를 늦추는 연습",
    "5월 · 어떤 순간에 쉬어 갔나요?",
  ]);
  await expect(overlap.getByText("창가에서 차를 마셨어요.")).toBeVisible();
  await expect(overlap.getByText("동네를 한 바퀴 걸었어요.")).toBeVisible();
});

test.describe("겹친 사람 장 터치", () => {
  test.use({ hasTouch: true });
  for (const [mode, chapter] of [
    ["many", 8],
    ["few", 7],
  ] as const) {
    test(`V157 ${mode}에서 세로 손짓은 장을 유지하고 오른쪽 한 번은 넘긴다`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "390px", "390px 터치");
      await page.goto(path + mode + "#c=" + chapter);
      const overlap = page.getByRole("group", { name: "나와 겹친 사람" });
      const scene = overlap.locator(".story-scene");
      const { x: left, y: top, width } = (await scene.boundingBox())!;
      const x = Math.round(left + width - 60);
      const y = Math.round(top + 320);
      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (const dy of [20, 40, 60, 80, 100]) {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y - dy }],
        });
      }
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect(overlap).toBeVisible();
      if (mode === "many") {
        await expect
          .poll(() => scene.evaluate((element) => element.scrollTop))
          .toBeGreaterThan(0);
        await scene.evaluate((element) => {
          element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
        });
        await expect
          .poll(() =>
            scene.evaluate(
              (element) =>
                element.scrollTop > 0 &&
                element.scrollTop + element.clientHeight <
                  element.scrollHeight - 1,
            ),
          )
          .toBe(true);
      }
      await page.touchscreen.tap(x, y);
      await expect(
        page.getByRole("group", { name: "한 장 요약" }),
      ).toBeVisible();
    });
  }
});

test("V156 V157 주제와 이름이 순서대로 나타나고 탭으로 끝 상태를 연다", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "390px", "390px 움직임 기록");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const pause = document.createElement("style");
      pause.textContent =
        ".story-scene.play * { animation-play-state: paused !important; }";
      document.head.append(pause);
    });
  });
  const scene = page.locator(".story-scene");
  for (const [mode, chapter] of [
    ["many", 8],
    ["few", 7],
  ] as const) {
    await page.goto(path + mode + "#c=" + chapter);
    await expect(
      scene.getByRole("heading", { level: 2 }).first(),
    ).toBeVisible();
    const delays = await scene.evaluate((element) =>
      Array.from(element.querySelectorAll("h2, h2 + ul li")).map((item) =>
        parseFloat(getComputedStyle(item).getPropertyValue("--d")),
      ),
    );
    expect(new Set(delays).size).toBe(delays.length);
    expect(delays[0]).toBeLessThan(delays[1]!);
    for (const ms of [0, 400, 800, 1600]) {
      const count = await scene.evaluate((element, time) => {
        const animations = element.getAnimations({ subtree: true });
        for (const animation of animations) animation.currentTime = time;
        return animations.length;
      }, ms);
      expect(count).toBeGreaterThan(0);
      const name = `overlap-${mode}-${ms}ms`;
      const path = info.outputPath(name + ".png");
      await page.screenshot({ path });
      await info.attach(name, { path, contentType: "image/png" });
    }
    await scene.click({ position: { x: 300, y: 100 } });
    await expect(scene).toHaveClass(/\bdone\b/);
    await expect(page).toHaveURL(new RegExp("#c=" + chapter + "$"));
  }
});

test("V120–V125 공통 미리보기에서 이어진 이야기 다음에 연결 장을 연다", async ({
  page,
}) => {
  await page.goto("/dev/checkout-story?profile=many#c=7");
  await expect(
    page.getByRole("group", { name: "이어진 이야기" }),
  ).toBeVisible();
  for (const title of [
    "나의 서랍",
    "공통 질문의 내 답",
    "같은 질문, 다른 사람의 답",
    "나와 겹친 사람",
  ]) {
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("group", { name: title })).toBeVisible();
  }
});
