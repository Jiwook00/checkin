import { test as base, expect } from "@playwright/test";

export { expect };
export const test = base.extend<{
  checkScreen: (name: string, fullPage?: boolean) => Promise<void>;
}>({
  checkScreen: async ({ page }, run, info) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error")
        errors.push(message.text() + " " + message.location().url);
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await run(async (name, fullPage = true) => {
      await test.step(name, async () => {
        const path = info.outputPath(name + ".png");
        await page.screenshot({ path, animations: "disabled", fullPage });
        await info.attach(name, { path, contentType: "image/png" });
        await expect
          .poll(() =>
            page.evaluate(() => {
              const root = document.documentElement;
              const scrollable = Array.from(
                document.querySelectorAll("*"),
              ).filter((element) =>
                ["auto", "scroll"].includes(
                  getComputedStyle(element).overflowX,
                ),
              );
              return [root, ...scrollable]
                .filter((element) => element.scrollWidth > element.clientWidth)
                .map((element) => ({
                  tag: element.tagName,
                  width: element.clientWidth,
                  content: element.scrollWidth,
                }));
            }),
          )
          .toEqual([]);
        await expect
          .poll(() =>
            page.evaluate(() =>
              Array.from(document.images)
                .filter((img) => !img.complete || img.naturalWidth === 0)
                .map((img) => img.currentSrc || img.src),
            ),
          )
          .toEqual([]);
        expect(errors).toEqual([]);
      });
    });
    expect(errors).toEqual([]);
  },
});
