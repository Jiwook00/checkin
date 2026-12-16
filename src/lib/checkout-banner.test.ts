// V56·V57 체크아웃 띠 기간과 닫기 (docs/acceptance.md, #316)
import { describe, expect, it } from "vitest";
import {
  CHECKOUT_BANNER_KEY,
  dismissCheckoutBanner,
  isCheckoutBannerDismissed,
  CHECKOUT_ENTRY_ENABLED,
  isCheckoutBannerPeriod,
  isCheckoutBannerVisible,
} from "./checkout-banner";

describe("띠 기간", () => {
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

describe("띠 닫기", () => {
  it("V57 닫으면 저장소에 남겨 다시 열어도 보이지 않는다", () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
    expect(isCheckoutBannerDismissed(storage)).toBe(false);
    dismissCheckoutBanner(storage);
    expect(data.get(CHECKOUT_BANNER_KEY)).toBe("1");
    expect(isCheckoutBannerDismissed(storage)).toBe(true);
  });

  it("V57 저장소를 못 쓰면 오류 없이 닫히고 다음에는 다시 보인다", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(isCheckoutBannerDismissed(broken)).toBe(false);
    expect(() => dismissCheckoutBanner(broken)).not.toThrow();
    expect(isCheckoutBannerDismissed(undefined)).toBe(false);
    expect(() => dismissCheckoutBanner(undefined)).not.toThrow();
  });
});

describe("진입점 스위치", () => {
  const inPeriod = new Date("2026-12-20T12:00:00+09:00");

  it("V61 지금은 꺼져 있어 기간 안이어도 띠가 보이지 않는다", () => {
    expect(CHECKOUT_ENTRY_ENABLED).toBe(false);
    expect(isCheckoutBannerVisible(inPeriod)).toBe(false);
  });

  it("V61 켜면 기간 안에서만 보인다", () => {
    expect(isCheckoutBannerVisible(inPeriod, true)).toBe(true);
    expect(
      isCheckoutBannerVisible(new Date("2026-12-11T12:00:00+09:00"), true),
    ).toBe(false);
  });
});
