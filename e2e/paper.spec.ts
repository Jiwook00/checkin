import { expect, goToDecember, mockReleases, test } from "./screen";
import type { Page } from "@playwright/test";

// 화면 오른쪽 가장자리(본문 바깥 여백)에서 보이는 바탕색과 paper-bg 토큰 값을 돌려준다
function backgrounds(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--color-paper-bg)";
    document.body.append(probe);
    const token = getComputedStyle(probe).backgroundColor;
    probe.remove();
    let element = document.elementFromPoint(
      window.innerWidth - 4,
      window.innerHeight / 2,
    );
    let seen = "";
    while (element) {
      const color = getComputedStyle(element).backgroundColor;
      if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") {
        seen = color;
        break;
      }
      element = element.parentElement;
    }
    return { token, seen };
  });
}

test("F19 기록 밖 탭의 바탕은 paper-bg이고 가로 스크롤이 없다", async ({
  page,
  checkScreen,
}) => {
  await mockReleases(page);
  // CI의 로컬 Supabase는 저장소(storage-api)를 띄우지 않는다. 사진첩은 빈 앨범으로 본다
  await page.route("**/storage/v1/object/list/checkin-images", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "관리자", exact: true }).click();
  await expect(page.getByRole("button", { name: "다음 달" })).toBeVisible();

  for (const [path, name] of [
    ["/vote", "일정"],
    ["/photos", "사진첩"],
    ["/updates", "업데이트"],
    ["/profile", "프로필"],
    ["/admin", "관리"],
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(path);
    await page.waitForLoadState("networkidle");
    const { token, seen } = await backgrounds(page);
    expect(seen, name).toBe(token);
    await checkScreen(name);
  }
});

test("F20 글 추가 모달은 Esc·바깥·닫기로 닫히고 포커스가 돌아간다", async ({
  page,
  checkScreen,
}, info) => {
  await page.clock.setFixedTime(new Date("2026-12-02T12:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "서연", exact: true }).click();
  await goToDecember(page);

  const add = page.getByRole("button", { name: "+ 글 추가" });
  const dialog = page.getByRole("dialog", { name: "글 등록 방식 선택" });

  const open = async () => {
    await add.click();
    await expect(dialog).toBeVisible();
  };
  const closedWithFocus = async () => {
    await expect(dialog).toBeHidden();
    await expect(add).toBeFocused();
  };

  await open();
  if (info.project.name === "390px") {
    // 폰에서는 아래에서 올라오는 시트: 화면 너비 그대로, 아래에 붙는다(올라오는 움직임이 끝난 뒤)
    await expect
      .poll(async () => {
        const box = await dialog.boundingBox();
        return box && [box.width, Math.round(box.y + box.height)];
      })
      .toEqual([390, 844]);
  }
  await checkScreen("글 추가 모달", false);
  await page.keyboard.press("Escape");
  await closedWithFocus();

  await open();
  await page.mouse.click(4, 4);
  await closedWithFocus();

  await open();
  await dialog.getByRole("button", { name: "닫기" }).click();
  await closedWithFocus();
});
