import { afterEach, expect, it, vi } from "vitest";
import { appNow } from "./clock";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("#291 appNow는 호출할 때마다 현재 시각을 반환한다", () => {
  vi.useFakeTimers();
  const before = new Date("2026-12-31T14:59:59Z");
  const after = new Date("2026-12-31T15:00:00Z");

  vi.setSystemTime(before);
  expect(appNow()).toEqual(before);

  vi.setSystemTime(after);
  expect(appNow()).toEqual(after);
});

it("D4 데모에서는 앱 시계가 2027년 1월 20일로 고정된다", async () => {
  vi.stubGlobal("location", { pathname: "/demo" });
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2030-02-01T12:00:00Z"));
  const { appNow: demoNow } = await import("./clock");

  expect(demoNow()).toEqual(new Date("2027-01-20T00:00:00+09:00"));
  vi.advanceTimersByTime(1000);
  expect(demoNow()).toEqual(new Date("2027-01-20T00:00:00+09:00"));
});
