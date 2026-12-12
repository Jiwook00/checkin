import { createContext, useContext } from "react";

// 일반 세션은 Provider 없이 기존 버튼 동작을 이어간다.
export const DemoGuardContext = createContext<() => boolean>(() => false);

export function useDemoGuard() {
  return useContext(DemoGuardContext);
}
