const RECORD_BASE_PATH = "/dev/record";
const base = RECORD_BASE_PATH.replace(/\/$/, "");
export const RECORD_ROUTE = `${base}/*`;

export function recordPath(month: string, id?: string): string {
  const path = `${base}/${month.replace("-", "/")}`;
  return id ? `${path}/${encodeURIComponent(id)}` : path;
}

export function parseRecordPath(rest: string | undefined) {
  const match = /^(\d{4})\/(0[1-9]|1[0-2])(?:\/([^/]+))?\/?$/.exec(rest ?? "");
  return { month: match ? `${match[1]}-${match[2]}` : null, id: match?.[3] };
}
