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

test("V123 V124 V125 겹친 주제가 많으면 네 가지를 표시하고 하나면 두 답을 잇는다", async ({
  page,
  checkScreen,
}) => {
  await page.goto(path + "many#c=8");
  const map = page.getByRole("group", { name: "나와 겹친 사람" });
  await expect(map.getByRole("heading")).toHaveText([
    "일상의 속도를 늦추는 연습",
    "서로의 취향",
    "공간을 만드는 일",
    "작은 여행의 기록",
  ]);
  await expect(map.getByRole("list").nth(0).getByRole("listitem")).toHaveText([
    "가람",
    "나래",
    "외 2명",
  ]);
  await expect(map.getByRole("list").nth(1).getByRole("listitem")).toHaveText([
    "다솜",
    "라온",
    "가람",
  ]);
  await expect(map.getByText(/공유 이미지에는 넣지 않아요/)).toBeVisible();
  await checkScreen("overlap-many");
  await page.goto(path + "few#c=7");
  await expect(map.getByRole("heading")).toHaveText([
    "일상의 속도를 늦추는 연습",
    "5월 · 어떤 순간에 쉬어 갔나요?",
  ]);
  await expect(map.getByText("창가에서 차를 마셨어요.")).toBeVisible();
  await expect(map.getByText("동네를 한 바퀴 걸었어요.")).toBeVisible();
  await checkScreen("overlap-few");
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
