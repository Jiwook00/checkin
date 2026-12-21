// 기록 화면 왼쪽 칸의 "2026 체크아웃" 카드 (#316·#371, V56·V61)
import { IS_DEMO } from "./demo/mode";
import { getRecordToday } from "./record";

// 앱 안의 체크아웃 진입점(카드) 전체 스위치. 출시할 때 true로 켠다.
// /checkout/2026 경로는 이 값과 상관없이 URL로 열린다.
export const CHECKOUT_ENTRY_ENABLED = false;

// 서울 날짜 기준, 양 끝 포함
export const CHECKOUT_BANNER_FROM = "2026-12-12";
export const CHECKOUT_BANNER_TO = "2027-01-31";

export function isCheckoutBannerPeriod(now: Date): boolean {
  const today = getRecordToday(now);
  return today >= CHECKOUT_BANNER_FROM && today <= CHECKOUT_BANNER_TO;
}

// 둘러보기(/demo)에는 체크아웃 카드가 없다 (owner 결정, D11)
export function isCheckoutBannerVisible(
  now: Date,
  enabled: boolean = CHECKOUT_ENTRY_ENABLED,
  demo: boolean = IS_DEMO,
): boolean {
  return !demo && enabled && isCheckoutBannerPeriod(now);
}
