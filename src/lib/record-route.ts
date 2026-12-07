const RECORD_BASE_PATH = "/dev/record";
const base = RECORD_BASE_PATH.replace(/\/$/, "");
export const RECORD_ROUTE = `${base}/*`;

export function recordPath(month: string, id?: string): string {
  const path = `${base}/${month.replace("-", "/")}`;
  return id ? `${path}/${encodeURIComponent(id)}` : path;
}

export function recordYearPath(year: number): string {
  return `${base}/${String(year).padStart(4, "0")}`;
}

// 연도 보기는 `/YYYY`, 달·글은 `/YYYY/MM[/id]`
export function parseRecordPath(rest: string | undefined) {
  const yearMatch = /^(\d{4})\/?$/.exec(rest ?? "");
  const match = /^(\d{4})\/(0[1-9]|1[0-2])(?:\/([^/]+))?\/?$/.exec(rest ?? "");
  return {
    year: yearMatch ? Number(yearMatch[1]) : null,
    month: match ? `${match[1]}-${match[2]}` : null,
    id: match?.[3],
  };
}
