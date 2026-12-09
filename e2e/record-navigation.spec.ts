import { expect, test } from "./screen";

const id = "00000000-0000-4000-b000-000000000003";
const title = "11월 회고: 배포까지 갔다";
// 12월 날짜가 확정되기 전이라 `/`는 지난 11월 모임을 연다
const currentMonth = "10월을 돌아보는 날";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
});

test("F8 옛 주소로 로그인해도 맞는 기록이 열린다", async ({ page }) => {
  await page.goto(`/articles/${id}`);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page).toHaveURL(`/2026/12/${id}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: currentMonth })).toBeVisible();
  const menuButton = page.getByRole("button", { name: "메뉴 열기" });
  if (await menuButton.isVisible()) await menuButton.click();
  await expect(
    page.getByRole("link", { name: "관리", exact: true }),
  ).toHaveCount(0);

  await page.goto("/admin/reminders");
  await expect(page).toHaveURL("/");
  await page.goto("/archive");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: currentMonth })).toBeVisible();

  await page.goto("/articles/없는-글");
  await expect(page).toHaveURL("/");
  await page.goto("/dev/record/2026");
  await expect(page).toHaveURL("/2026");
  await page.goto(`/dev/record/2026/12/${id}`);
  await expect(page).toHaveURL(`/2026/12/${id}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.goto("/2026/2");
  await expect(
    page.getByRole("heading", { name: "1월을 돌아보는 날" }),
  ).toBeVisible();
  await page.goto("/2026/123");
  await expect(page).toHaveURL("/");
});

test("F8 Google OAuth의 루트 콜백에서 처음 열었던 글로 돌아간다", async ({
  page,
  browser,
  baseURL,
}) => {
  const seedPage = await browser.newPage();
  let fragment: URLSearchParams;
  try {
    await seedPage.goto(baseURL!);
    const token = seedPage.waitForResponse(
      /\/auth\/v1\/token\?grant_type=password/,
    );
    await seedPage.getByRole("button", { name: "서연", exact: true }).click();
    const session = await (await token).json();
    fragment = new URLSearchParams({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: String(session.expires_in),
      token_type: session.token_type,
    });
  } finally {
    await seedPage.close();
  }

  // Google의 외부 화면만 대신하고, 콜백의 세션 처리와 멤버 확인은 로컬 Auth를 통과한다.
  await page.route("**/auth/v1/authorize?**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toBe(baseURL);
    await route.fulfill({
      status: 302,
      headers: { location: `${baseURL}/#${fragment}` },
    });
  });
  // 콜백의 토큰은 로컬 Auth의 실제 시계로 발급되므로 이 테스트는 고정 시계를 풀고 돈다.
  await page.clock.setFixedTime(new Date());
  await page.goto(`/articles/${id}?from=discord#comments`);
  await page.getByRole("button", { name: "Google로 로그인" }).click();
  await expect(page).toHaveURL(`/2026/12/${id}?from=discord#comments`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("F9 같은 메뉴에서 기존 탭과 프로필을 열고 로그아웃한다", async ({
  page,
  checkScreen,
}, info) => {
  const mobile = info.project.name === "390px";
  // CI는 Storage를 띄우지 않으므로 사진첩은 빈 버킷 응답으로 확인한다.
  await page.route("**/storage/v1/object/list/checkin-images", (route) =>
    route.fulfill({ json: [] }),
  );
  // 메뉴 이동은 GitHub 릴리스 API의 호출 한도와 관계없이 검사한다.
  await page.route(
    "https://api.github.com/repos/Jiwook00/checkin/releases",
    (route) => route.fulfill({ json: [] }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  await expect(page.getByRole("heading", { name: currentMonth })).toBeVisible();
  await checkScreen("기록");
  const menu = page.getByRole("navigation", { name: "메뉴", exact: true });
  const openMenu = page.getByRole("button", { name: "메뉴 열기" });
  if (mobile) {
    await openMenu.click();
    await checkScreen("폰 서랍", false);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
  const rail = mobile ? null : await menu.boundingBox();
  const tabs = [
    { label: "일정", path: "/vote", text: "12월 모임 날을 고르고 있어요" },
    { label: "사진첩", path: "/photos", text: "아직 사진이 없어요." },
    { label: "업데이트", path: "/updates", text: "업데이트" },
    { label: "관리", path: "/admin", text: "관리" },
  ];
  for (const { label, path, text } of tabs) {
    if (mobile) await openMenu.click();
    await menu.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    const content =
      path === "/photos"
        ? page.getByText(text, { exact: true })
        : page.getByRole("heading", { name: text, exact: true });
    await expect(content).toBeVisible();
    await expect(page.getByRole("button", { name: "이전 달" })).toHaveCount(0);
    if (mobile) {
      await expect(menu).toBeHidden();
    } else {
      expect(await menu.boundingBox()).toEqual(rail);
      await expect(
        menu.getByRole("link", { name: label, exact: true }),
      ).toHaveAttribute("aria-current", "page");
    }
    if (path === "/vote") await checkScreen("일정");
  }

  const account = page.getByRole("button", { name: "계정 메뉴" });
  await (mobile ? openMenu : account).click();
  if (!mobile) await checkScreen("얼굴 메뉴");
  await page.getByRole("link", { name: "프로필", exact: true }).click();
  await expect(page).toHaveURL("/profile");
  await expect(page.getByRole("heading", { name: "관리자" })).toBeVisible();
  await (mobile ? openMenu : account).click();
  // 프로필 화면의 설정 카드에도 로그아웃이 있어서 메뉴 안의 것으로 좁힌다 (F24)
  const logoutMenu = mobile
    ? page.getByRole("dialog", { name: "탭 메뉴" })
    : menu;
  await logoutMenu
    .getByRole("button", { name: "로그아웃", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Google로 로그인" }),
  ).toBeVisible();
});
