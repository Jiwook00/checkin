// 기록 화면 맨 위 "2026 체크아웃이 도착했어요" 띠 (#316, V56·V57)
import { getRecordToday } from "./record";

// 앱 안의 체크아웃 진입점(띠) 전체 스위치. 출시할 때 true로 켠다.
// /checkout/2026 경로는 이 값과 상관없이 URL로 열린다.
export const CHECKOUT_ENTRY_ENABLED = false;

// 서울 날짜 기준, 양 끝 포함
export const CHECKOUT_BANNER_FROM = "2026-12-12";
export const CHECKOUT_BANNER_TO = "2027-01-31";
export const CHECKOUT_BANNER_KEY = "checkin:checkout-2026-banner-dismissed";

export function isCheckoutBannerPeriod(now: Date): boolean {
  const today = getRecordToday(now);
  return today >= CHECKOUT_BANNER_FROM && today <= CHECKOUT_BANNER_TO;
}

export function isCheckoutBannerVisible(
  now: Date,
  enabled: boolean = CHECKOUT_ENTRY_ENABLED,
): boolean {
  return enabled && isCheckoutBannerPeriod(now);
}

type BannerStorage = Pick<Storage, "getItem" | "setItem">;

export function isCheckoutBannerDismissed(storage: BannerStorage | undefined) {
  try {
    return storage?.getItem(CHECKOUT_BANNER_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissCheckoutBanner(storage: BannerStorage | undefined) {
  try {
    storage?.setItem(CHECKOUT_BANNER_KEY, "1");
  } catch {
    // 저장소를 막은 브라우저는 다음에 띠를 다시 본다
  }
}

export function bannerStorage(): BannerStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
