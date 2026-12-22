import { afterEach, describe, expect, it, vi } from "vitest";
import { FONT_WAIT_MS, fontsFor } from "./checkout-fonts";

const setFonts = (fonts: unknown) => vi.stubGlobal("document", { fonts });
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("V150 체크아웃 장은 글꼴이 준비된 뒤 움직인다", () => {
  it("V150 장 글자의 글꼴을 요청하고 받아지면 끝난다", async () => {
    const load = vi.fn().mockResolvedValue([]);
    setFonts({ load });
    await fontsFor("작은 화분을 창가에 옮겼다.");
    expect(load).toHaveBeenCalled();
    expect(
      load.mock.calls.every(
        ([, text]) => text === "작은 화분을 창가에 옮겼다.",
      ),
    ).toBe(true);
  });

  it("V150 글꼴이 늦으면 기다리는 시간을 넘기지 않고 그냥 시작한다", async () => {
    vi.useFakeTimers();
    setFonts({ load: () => new Promise(() => {}) });
    let done = false;
    void fontsFor("글").then(() => (done = true));
    await vi.advanceTimersByTimeAsync(FONT_WAIT_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(done).toBe(true);
  });

  it("V150 글꼴 API가 없거나 받기에 실패해도 막히지 않는다", async () => {
    setFonts(undefined);
    await fontsFor("글");
    setFonts({ load: () => Promise.reject(new Error("net")) });
    await fontsFor("글");
  });
});
