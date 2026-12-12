/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { checkoutOgPlugin } from "./scripts/checkout-og.mjs";

export default defineConfig({
  plugins: [react(), tailwindcss(), checkoutOgPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
  },
  test: {
    // supabase/functions 는 Deno라 deno test 가 돈다 (#146)
    include: ["src/**/*.test.{ts,tsx}"],
    // .env의 운영 Supabase에 테스트가 붙지 않게 닫힌 주소로 덮는다
    env: {
      VITE_SUPABASE_URL: "http://127.0.0.1:1",
      VITE_SUPABASE_ANON_KEY: "test",
    },
  },
});
