import type { Plugin } from "vite";

export const SITE_URL: string;
export const CHECKOUT_OG: {
  title: string;
  description: string;
  path: string;
  image: string;
  width: number;
  height: number;
};
export const CHECKOUT_HTML_FILE: string;
export function injectCheckoutOg(
  html: string,
  text?: { title: string; description: string },
): string;
export function checkCheckoutOg(dist: string): string[];
export function checkoutOgPlugin(): Plugin;
