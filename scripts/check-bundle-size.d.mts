export const MAX_FIRST_JS_GZIP_KB: number;
export function firstScreenScripts(html: string): string[];
export function checkBundle(dist: string): {
  files: string[];
  kb: number;
  problems: string[];
};
