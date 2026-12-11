import { expect, test } from "./screen";

const checkinMe = "**/rest/v1/rpc/checkin_me";
const articleList = "**/rest/v1/checkin_retrospectives?*";

test("#279 로그인 확인은 한 번만 하고, 확인 중에도 첫 화면 데이터를 요청한다", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (
      [
        "/rest/v1/rpc/checkin_me",
        "/rest/v1/checkin_allowed_members",
        "/rest/v1/checkin_members",
      ].includes(path)
    ) {
      requests.push(path);
    }
  });

  const { promise: release, resolve } = Promise.withResolvers<void>();
  await page.route(checkinMe, async (route) => {
    await release;
    await route.continue();
  });

  await page.goto("/");
  const verification = page.waitForRequest(checkinMe, { timeout: 5000 });
  const articles = page.waitForRequest(articleList, { timeout: 5000 });
  try {
    await page.getByRole("button", { name: "민지", exact: true }).click();
    await Promise.all([verification, articles]);
    // 확인 중 같은 사용자로 TOKEN_REFRESHED가 와도 다시 확인하지 않는다.
    await page.evaluate(async () => {
      const clientModule = "/src/lib/supabase.ts";
      const { supabase } = await import(clientModule);
      const { error } = await supabase.auth.refreshSession();
      if (error) throw error;
    });
    await expect(page.getByTestId("month-banner")).toHaveCount(0);
  } finally {
    resolve();
  }
  await expect(page.getByTestId("month-banner")).toBeVisible();
  expect(requests).toEqual(["/rest/v1/rpc/checkin_me"]);

  requests.length = 0;
  await page.reload();
  await expect(page.getByTestId("month-banner")).toBeVisible();
  expect(requests).toEqual(["/rest/v1/rpc/checkin_me"]);
});
