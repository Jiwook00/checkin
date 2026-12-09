import { useSyncExternalStore } from "react";

// Tailwind의 md(48rem) 미만. CSS로 숨기는 대신 한쪽만 그려서 같은 버튼이 두 번 생기지 않게 한다
const QUERY = "(max-width: 47.999rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function usePhoneWidth(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
