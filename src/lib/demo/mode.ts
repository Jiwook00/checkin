// 둘러보기 모드 판별 (#292, 에픽 #290). 주소 `/demo`로 같은 앱을 예시 데이터로 띄운다.
// 모드는 페이지를 불러올 때 한 번 정해진다. 들어가고 나가는 길은 전체 페이지 이동이라 상태가 섞이지 않는다.

export const DEMO_BASENAME = "/demo";

export function isDemoPath(pathname: string): boolean {
  return pathname === DEMO_BASENAME || pathname.startsWith(`${DEMO_BASENAME}/`);
}

// 출시 전까지는 개발 서버에서만 켠다. 마지막 이슈(#297)에서 `dev` 조건을 뺀다
export function detectDemo(pathname: string, dev: boolean): boolean {
  return dev && isDemoPath(pathname);
}

export const IS_DEMO = detectDemo(
  typeof location === "undefined" ? "/" : location.pathname,
  import.meta.env.DEV,
);

export const ROUTER_BASENAME = IS_DEMO ? DEMO_BASENAME : undefined;
