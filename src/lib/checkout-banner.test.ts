// V56·V61 체크아웃 카드 기간과 스위치 (docs/acceptance.md, #316·#371)
import { describe, expect, it } from "vitest";
import {
  CHECKOUT_ENTRY_ENABLED,
  isCheckoutBannerPeriod,
  isCheckoutBannerVisible,
} from "./checkout-banner";

describe("카드 기간", () => {
  it("V56 서울 날짜 2026-12-12부터 2027-01-31까지(양 끝 포함)만 보인다", () => {
    const at = (iso: string) => isCheckoutBannerPeriod(new Date(iso));
    expect(at("2026-12-11T23:59:59+09:00")).toBe(false);
    expect(at("2026-12-12T00:00:00+09:00")).toBe(true);
    expect(at("2027-01-01T12:00:00+09:00")).toBe(true);
    expect(at("2027-01-31T23:59:59+09:00")).toBe(true);
    expect(at("2027-02-01T00:00:00+09:00")).toBe(false);
  });

  it("V56 서울 날짜로 센다 (UTC로는 11일이어도 서울이 12일이면 보인다)", () => {
    expect(isCheckoutBannerPeriod(new Date("2026-12-11T15:30:00Z"))).toBe(true);
    expect(isCheckoutBannerPeriod(new Date("2027-01-31T15:30:00Z"))).toBe(
      false,
    );
  });
});

describe("진입점 스위치", () => {
  const inPeriod = new Date("2026-12-20T12:00:00+09:00");

  it("V61 출시 스위치는 켜져 있어 기간 안에 카드가 보인다", () => {
    expect(CHECKOUT_ENTRY_ENABLED).toBe(true);
    expect(isCheckoutBannerVisible(inPeriod)).toBe(true);
    expect(isCheckoutBannerVisible(inPeriod, false)).toBe(false);
  });

  it("V61 켜면 기간 안에서만 보인다", () => {
    expect(isCheckoutBannerVisible(inPeriod, true)).toBe(true);
    expect(
      isCheckoutBannerVisible(new Date("2026-12-11T12:00:00+09:00"), true),
    ).toBe(false);
  });

  it("D11 둘러보기에서는 켜도, 기간 안이어도 카드가 없다", () => {
    expect(isCheckoutBannerVisible(inPeriod, true, true)).toBe(false);
  });
});
