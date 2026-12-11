import { afterEach, describe, expect, it, vi } from "vitest";
import {
  handleChunkLoadFailure,
  preloadOnIdle,
  shouldSkipIdlePreload,
} from "./screens";

afterEach(() => {
  vi.useRealTimers();
});

describe("P12 화면 코드를 미리 받는다", () => {
  it("P12 놀고 있을 때 하나씩 차례로 받는다", async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    const loader = (name: string) => () => {
      calls.push(name);
      return Promise.resolve();
    };
    preloadOnIdle([loader("a"), loader("b"), loader("c")], undefined);
    expect(calls).toEqual([]); // 첫 화면을 그리는 동안엔 받지 않는다
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toEqual(["a", "b", "c"]);
  });

  it("P12 취소하면 더 받지 않는다", async () => {
    vi.useFakeTimers();
    const load = vi.fn(() => Promise.resolve());
    const cancel = preloadOnIdle([load, load], undefined);
    cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(load).not.toHaveBeenCalled();
  });

  it("P12 받기가 실패해도 다음 조각을 받고 오류를 밖으로 내지 않는다", async () => {
    vi.useFakeTimers();
    const ok = vi.fn(() => Promise.resolve());
    preloadOnIdle([() => Promise.reject(new Error("offline")), ok], undefined);
    await vi.advanceTimersByTimeAsync(1000);
    expect(ok).toHaveBeenCalledOnce();
  });

  it("P12 데이터 절약 모드나 아주 느린 망이면 몰래 받지 않는다", async () => {
    expect(shouldSkipIdlePreload({ saveData: true })).toBe(true);
    expect(shouldSkipIdlePreload({ effectiveType: "2g" })).toBe(true);
    expect(shouldSkipIdlePreload({ effectiveType: "4g" })).toBe(false);
    expect(shouldSkipIdlePreload(undefined)).toBe(false);

    vi.useFakeTimers();
    const load = vi.fn(() => Promise.resolve());
    preloadOnIdle([load], { saveData: true });
    await vi.advanceTimersByTimeAsync(1000);
    expect(load).not.toHaveBeenCalled();
  });
});

describe("P13 새 배포로 옛 조각이 사라졌을 때", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
  };

  it("P13 처음 실패하면 새로고침한다", () => {
    const reload = vi.fn();
    expect(handleChunkLoadFailure(memory(), reload, 1_000)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("P13 새로고침 직후 또 실패하면 반복하지 않고 오류 화면으로 둔다", () => {
    const storage = memory();
    const reload = vi.fn();
    handleChunkLoadFailure(storage, reload, 1_000);
    expect(handleChunkLoadFailure(storage, reload, 5_000)).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("P13 한참 뒤 다시 새 배포가 있으면 또 새로고침한다", () => {
    const storage = memory();
    const reload = vi.fn();
    handleChunkLoadFailure(storage, reload, 1_000);
    expect(handleChunkLoadFailure(storage, reload, 60_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("P13 저장소를 못 쓰면 새로고침하지 않는다(무한 반복 방지)", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => undefined,
    };
    const reload = vi.fn();
    expect(handleChunkLoadFailure(broken, reload, 1_000)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
