import { IS_DEMO } from "./demo/mode";

export const DEMO_NOW = new Date("2027-01-20T00:00:00+09:00");

export function appNow(): Date {
  return IS_DEMO ? new Date(DEMO_NOW) : new Date();
}
