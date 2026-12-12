import { DemoBlockedError } from "./errors";
import { IS_DEMO } from "./mode";

export function assertCanWrite() {
  if (IS_DEMO) throw new DemoBlockedError();
}
