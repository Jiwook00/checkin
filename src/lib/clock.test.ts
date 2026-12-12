import { afterEach, expect, it, vi } from "vitest";
import { appNow } from "./clock";

afterEach(() => vi.useRealTimers());

it("#291 appNow는 호출할 때마다 현재 시각을 반환한다", () => {
  vi.useFakeTimers();
  const before = new Date("2026-12-31T14:59:59Z");
  const after = new Date("2026-12-31T15:00:00Z");

  vi.setSystemTime(before);
  expect(appNow()).toEqual(before);

  vi.setSystemTime(after);
  expect(appNow()).toEqual(after);
});
