import { useState } from "react";
import { Link } from "react-router-dom";
import {
  bannerStorage,
  dismissCheckoutBanner,
  isCheckoutBannerDismissed,
  isCheckoutBannerVisible,
} from "../../lib/checkout-banner";
import { IS_DEMO } from "../../lib/demo/mode";

interface CheckoutBannerProps {
  now: Date;
}

// 기록 화면 맨 위 띠: 연말 결산 "2026 체크아웃"으로 가는 입구 (#316, F42).
// 달 배너 위에 흐름대로 놓여 내용을 가리지 않는다. 둘러보기에서는 그리지 않는다.
export default function CheckoutBanner({ now }: CheckoutBannerProps) {
  const [dismissed, setDismissed] = useState(() =>
    isCheckoutBannerDismissed(bannerStorage()),
  );
  if (IS_DEMO || dismissed || !isCheckoutBannerVisible(now)) return null;

  return (
    <section
      aria-label="2026 체크아웃 안내"
      className="mb-3 flex items-center rounded-paper-card bg-stage-bg text-paper-bg"
    >
      <Link
        to="/checkout/2026"
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-paper-card py-3 pl-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
      >
        <span
          aria-hidden="true"
          className="grid size-9 flex-none place-items-center rounded-full border-2 border-stage-stamp font-paper-display text-xs leading-none text-stage-stamp"
        >
          2026
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-paper-title text-[15px] leading-snug font-bold">
            2026 체크아웃이 도착했어요
          </span>
          <span className="block text-[13px] leading-snug text-stage-soft">
            올해 쓴 회고를 한 권으로 묶었어요
          </span>
        </span>
        <span aria-hidden="true" className="flex-none text-lg text-stage-soft">
          →
        </span>
      </Link>
      <button
        type="button"
        aria-label="닫기"
        onClick={() => {
          dismissCheckoutBanner(bannerStorage());
          setDismissed(true);
        }}
        className="grid size-11 flex-none place-items-center rounded-paper-card text-stage-soft hover:text-paper-bg focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-paper-bg"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M3 3l10 10M13 3L3 13"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </section>
  );
}
