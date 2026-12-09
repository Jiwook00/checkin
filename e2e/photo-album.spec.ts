import { expect, test } from "./screen";

const photos = [
  { width: 400, height: 300, color: "#e9a444" },
  { width: 400, height: 266, color: "#48658c" },
  { width: 300, height: 400, color: "#439995" },
  { width: 300, height: 390, color: "#de716a" },
  { width: 400, height: 305, color: "#988abb" },
  { width: 400, height: 300, color: "#c4779b" },
  { width: 400, height: 290, color: "#657f63" },
  { width: 400, height: 300, color: "#b57d51" },
];

test.beforeEach(async ({ page }) => {
  await page.route("**/storage/v1/object/list/checkin-images", (route) =>
    route.fulfill({
      json: photos.map((_, index) => ({ name: `${index + 1}.svg` })),
    }),
  );
  await page.route("**/images/photo-album/*.svg", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
    const { width, height, color } = photos[parseInt(name, 10) - 1];
    return route.fulfill({
      contentType: "image/svg+xml",
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><linearGradient id="sky" x2="25%" y2="100%"><stop stop-color="${color}"/><stop offset="1" stop-color="#3b405c"/></linearGradient></defs>
        <rect width="100" height="100" fill="url(#sky)"/>
        <circle cx="72" cy="25" r="8" fill="#fff" opacity=".6"/>
        <path d="M0 82 Q43 57 100 82 V100 H0Z" fill="#282e48" opacity=".3"/>
      </svg>`,
    });
  });
  await page.goto("/photos");
  await page.getByRole("button", { name: "서연", exact: true }).click();
});

test("F25 사진 벽과 라이트박스에서 사진을 보고 누른 사진으로 돌아간다", async ({
  page,
  checkScreen,
}, info) => {
  const wall = page.getByRole("list", { name: "사진 목록" });
  const openPhotos = wall.getByRole("button");
  await expect(openPhotos).toHaveCount(photos.length);
  const images = wall.locator("img");
  const columns = info.project.name === "1280px" ? 4 : 2;
  await expect
    .poll(() =>
      images.evaluateAll((elements) => {
        const imgs = elements as HTMLImageElement[];
        if (
          imgs.some(
            (img) =>
              img.loading !== "lazy" ||
              !img.naturalWidth ||
              Math.abs(
                img.clientHeight -
                  (img.clientWidth * img.naturalHeight) / img.naturalWidth,
              ) > 1,
          )
        ) {
          return 0;
        }
        return new Set(imgs.map((img) => img.getBoundingClientRect().left))
          .size;
      }),
    )
    .toBe(columns);
  await checkScreen("사진 벽");

  const secondPhoto = openPhotos.nth(1);
  const dialog = page.getByRole("dialog", { name: "사진 크게 보기" });
  const closedDialog = page.getByRole("dialog", {
    name: "사진 크게 보기",
    includeHidden: true,
  });
  await secondPhoto.click();
  await expect(dialog.getByRole("status")).toHaveText("2 / 8");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /\/2\.svg$/);
  await expect(dialog.getByRole("button")).toHaveCount(3);
  await checkScreen("라이트박스", false);

  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("status")).toHaveText("3 / 8");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /\/3\.svg$/);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.getByRole("status")).toHaveText("2 / 8");
  await page.keyboard.press("Escape");
  // 닫힘 이벤트가 앱 상태를 비워 대화상자가 DOM에서 사라진 뒤에 다시 연다.
  await expect(closedDialog).toHaveCount(0);
  await expect(secondPhoto).toBeFocused();

  await secondPhoto.press("Enter");
  await dialog.getByRole("button", { name: "이전 사진" }).click();
  await expect(dialog.getByRole("status")).toHaveText("1 / 8");
  await dialog.getByRole("button", { name: "다음 사진" }).click();
  await expect(dialog.getByRole("status")).toHaveText("2 / 8");
  await dialog.getByRole("button", { name: "닫기" }).click();
  // 닫힘 이벤트가 앱 상태를 비워 대화상자가 DOM에서 사라진 뒤에 다시 연다.
  await expect(closedDialog).toHaveCount(0);
  await expect(secondPhoto).toBeFocused();
});

test.describe("사진첩 터치", () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: "reduce" });

  test("G17 폰에서 사진을 양쪽으로 밀 수 있고 움직임 줄이기에서는 애니메이션이 없다", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "390px", "390px 터치 흐름");
    await page.getByRole("button", { name: "2번째 사진 열기" }).tap();
    const dialog = page.getByRole("dialog", { name: "사진 크게 보기" });
    const status = dialog.getByRole("status");
    const photo = dialog.getByRole("img");
    const cdp = await page.context().newCDPSession(page);

    const swipe = async (direction: -1 | 1) => {
      const box = await photo.boundingBox();
      expect(box).not.toBeNull();
      const x = Math.round(box!.x + box!.width / 2);
      const y = Math.round(box!.y + box!.height / 2);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + direction * 85, y }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    };

    await expect(status).toHaveText("2 / 8");
    await swipe(-1);
    await expect(status).toHaveText("3 / 8");
    await expect(photo).toHaveCSS("animation-name", "none");
    await swipe(1);
    await expect(status).toHaveText("2 / 8");
    await expect(photo).toHaveCSS("animation-name", "none");
  });
});
