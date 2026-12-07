import type { CSSProperties } from "react";

// 인라인 스타일로 CSS 변수(--mc, --fc 등)를 넘길 때 쓰는 타입
export type CssVars = CSSProperties & Record<`--${string}`, string>;
