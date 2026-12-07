const RECORD_BASE_PATH = "";
export const LEGACY_RECORD_ROUTE = "/dev/record/*";

export function recordPath(month: string, id?: string): string {
  const path = `${RECORD_BASE_PATH}/${month.replace("-", "/")}`;
  return id ? `${path}/${encodeURIComponent(id)}` : path;
}

export function recordYearPath(year: number): string {
  return `${RECORD_BASE_PATH}/${String(year).padStart(4, "0")}`;
}

// 연도 보기는 `/YYYY`, 달·글은 `/YYYY/MM[/id]`
export function parseRecordPath(rest: string | undefined) {
  const yearMatch = /^(\d{4})\/?$/.exec(rest ?? "");
  const match = /^(\d{4})\/(0?[1-9]|1[0-2])(?:\/([^/]+))?\/?$/.exec(rest ?? "");
  return {
    year: yearMatch ? Number(yearMatch[1]) : null,
    month: match ? `${match[1]}-${match[2]!.padStart(2, "0")}` : null,
    id: match?.[3],
  };
}
