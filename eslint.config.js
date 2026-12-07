import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  // supabase/functions 는 Deno라 deno lint 가 본다 (scripts/check-functions.sh, #146)
  globalIgnores([
    "dist",
    "supabase/functions",
    "playwright-report",
    "test-results",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
  // Type-aware rules follow the app and Vite tsconfig files.
  // Standalone scripts keep their existing lint rules.
  //
  // #147 이후에도 strictTypeChecked는 일괄 적용하지 않는다.
  // - 스타일: no-confusing-void-expression, restrict-template-expressions는
  //   이벤트 콜백·숫자 표시를 광범위하게 고치는 비용에 비해 현재 안전성 이득이 작다.
  // - 조건·단언: no-non-null-asserted-nullish-coalescing, no-non-null-assertion,
  //   no-unnecessary-boolean-literal-compare, no-unnecessary-condition,
  //   no-unnecessary-type-assertion은 외부 데이터의 보장과 방어 코드를 먼저 검토한다.
  // - 비동기·오류: await-thenable, no-implied-eval, only-throw-error,
  //   prefer-promise-reject-errors, require-await, return-await, unbound-method,
  //   use-unknown-in-catch-callback-variable는 호출·오류 경로를 기능별로 검증한 뒤 재평가한다.
  // - 컬렉션·변환: no-array-delete, no-base-to-string, no-dynamic-delete,
  //   no-for-in-array, no-misused-spread, restrict-plus-operands는 자료구조와
  //   값 변환 의도를 개별 호출에서 확인하는 작업으로 남긴다.
  // - API·타입 정리: no-deprecated, no-duplicate-type-constituents,
  //   no-extraneous-class, no-invalid-void-type, no-mixed-enums,
  //   no-redundant-type-constituents, no-unnecessary-type-arguments,
  //   no-unnecessary-type-parameters, no-useless-constructor,
  //   prefer-literal-enum-member, prefer-reduce-type-parameter,
  //   prefer-return-this-type, related-getter-setter-pairs, unified-signatures는
  //   API 마이그레이션이나 타입·선언 정리 때 별도로 검토한다.
  // - 표현식 정리: no-meaningless-void-operator, no-unnecessary-template-expression,
  //   no-unnecessary-type-conversion, no-useless-default-assignment는 표현식 정리로 보류한다.
  {
    files: ["src/**/*.{ts,tsx}", "vite.config.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-declaration-merging": "error",
      "@typescript-eslint/no-unsafe-enum-comparison": "error",
      "@typescript-eslint/no-unsafe-function-type": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "@typescript-eslint/no-unsafe-type-assertion": "error",
      "@typescript-eslint/no-unsafe-unary-minus": "error",
    },
  },
]);
