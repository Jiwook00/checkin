import type { Page } from "@playwright/test";
import { expect, test } from "./screen";

const detailsUrl = "**/auth/v1/oauth/authorizations/auth-1";
const consentUrl = "**/auth/v1/oauth/authorizations/auth-1/consent";
const consentPath = "/oauth/consent?authorization_id=auth-1";

async function mockDetails(page: Page) {
  await page.route(detailsUrl, (route) =>
    route.fulfill({
      json: {
        authorization_id: "auth-1",
        redirect_uri: "https://claude.example/callback",
        client: {
          id: "client-1",
          name: "Claude",
          uri: "https://claude.example",
          logo_uri: "",
        },
        user: { id: "u", email: "seoyeon@checkin.local" },
        scope: "openid email",
      },
    }),
  );
}

test("F43 비로그인은 로그인 화면을 보고, 로그인하면 같은 동의 주소를 연다", async ({
  page,
}) => {
  await mockDetails(page);
  await page.goto(consentPath);
  await expect(page.getByRole("button", { name: "서연" })).toBeVisible();
  await expect(page.getByRole("button", { name: "허용" })).toHaveCount(0);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page).toHaveURL(consentPath);
  await expect(page.getByRole("button", { name: "허용" })).toBeVisible();
});

test("F43 클라이언트 이름과 범위가 보이고 허용하면 받은 주소로 간다", async ({
  page,
  checkScreen,
}) => {
  await mockDetails(page);
  let body: unknown;
  await page.route(consentUrl, (route) => {
    body = route.request().postDataJSON();
    return route.fulfill({
      json: { redirect_url: "https://claude.example/callback?code=abc" },
    });
  });
  await page.route("https://claude.example/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>돌아온 곳</p>" }),
  );

  await page.goto(consentPath);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  const card = page.getByRole("region", { name: /체크인에 연결/ });
  await expect(card).toContainText("Claude");
  await expect(card).toContainText("체크인 계정으로 로그인");
  await expect(card).toContainText("이메일 주소 확인");
  await checkScreen("oauth-consent");

  await card.getByRole("button", { name: "허용" }).click();
  await expect(page).toHaveURL("https://claude.example/callback?code=abc");
  expect(body).toMatchObject({ action: "approve" });
});

test("F43 거절하면 거절 결과 주소로 간다", async ({ page }) => {
  await mockDetails(page);
  let body: unknown;
  await page.route(consentUrl, (route) => {
    body = route.request().postDataJSON();
    return route.fulfill({
      json: {
        redirect_url: "https://claude.example/callback?error=access_denied",
      },
    });
  });
  await page.route("https://claude.example/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>돌아온 곳</p>" }),
  );

  await page.goto(consentPath);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await page.getByRole("button", { name: "거절" }).click();
  await expect(page).toHaveURL(/error=access_denied/);
  expect(body).toMatchObject({ action: "deny" });
});

test("F43 화이트리스트 밖 계정은 동의 버튼 없이 멤버 아님 안내를 본다", async ({
  page,
  checkScreen,
}) => {
  await mockDetails(page);
  await page.route("**/rest/v1/rpc/checkin_me", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto(consentPath);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByText("접근 권한이 없는 계정입니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: "허용" })).toHaveCount(0);
  await checkScreen("oauth-consent-not-member");
});

test("F43 요청이 올바르지 않으면 오류 안내만 보인다", async ({ page }) => {
  await page.route(detailsUrl, (route) =>
    route.fulfill({ status: 404, json: { message: "not found" } }),
  );
  await page.goto(consentPath);
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await expect(page.getByText("연결 요청을 열 수 없어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "허용" })).toHaveCount(0);
});
