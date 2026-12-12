// 화면별 코드 조각 (#280). 첫 화면(기록 달 보기)에 필요 없는 화면은 여기서 따로 받는다.
// `lazy()`와 미리 받기가 같은 `import()`를 쓰므로 미리 받아 두면 화면을 열 때 기다리지 않는다.

import { IS_DEMO } from "./demo/mode";

export const loadWritePage = () => import("../components/WritePage");
export const loadVotePage = () => import("../components/VotePage");
export const loadProfilePage = () => import("../components/ProfilePage");
export const loadPhotoAlbumPage = () => import("../components/PhotoAlbumPage");
export const loadUpdatesPage = () => import("../components/UpdatesPage");
export const loadRecordReader = () =>
  import("../components/record/RecordReader");
export const loadAdminReminders = () =>
  import("../components/admin/AdminRemindersPage");
export const loadAdminAnnouncements = () =>
  import("../components/admin/AdminAnnouncementsPage");
export const loadAdminNavigation = () =>
  import("../components/admin/AdminNavigation");

type Loader = () => Promise<unknown>;

// 메뉴 주소 → 그 화면을 여는 데 필요한 조각
const ROUTE_LOADERS: Record<string, Loader[]> = {
  "/write": [loadWritePage],
  "/vote": [loadVotePage],
  "/profile": [loadProfilePage],
  "/photos": [loadPhotoAlbumPage],
  "/updates": [loadUpdatesPage],
  "/admin": [loadAdminNavigation, loadAdminReminders, loadAdminAnnouncements],
};

// 미리 받기는 덤이다. 실패해도 화면을 열 때 다시 받으므로 조용히 넘어간다.
function run(loader: Loader) {
  void loader().catch(() => undefined);
}

/** 메뉴에 손을 올리거나 포커스·터치할 때 그 화면의 조각을 먼저 받는다 */
export function preloadScreen(path: string) {
  for (const loader of ROUTE_LOADERS[path] ?? []) run(loader);
}

/** 링크에 펼쳐서 쓴다: `<Link to={to} {...preloadOn(to)}>` */
export const preloadOn = (path: string) => {
  const load = () => preloadScreen(path);
  return { onPointerEnter: load, onFocus: load, onTouchStart: load };
};

// Tiptap(gzip 121KB)과 관리자 화면은 자주 열리지 않아 idle에도 받지 않는다 (메뉴에 올릴 때만)
const IDLE_LOADERS: Loader[] = [
  loadRecordReader,
  loadVotePage,
  loadProfilePage,
  loadUpdatesPage,
  ...(!IS_DEMO ? [loadPhotoAlbumPage] : []),
];

interface SaveDataConnection {
  saveData?: boolean;
  effectiveType?: string;
}

/** 데이터 절약 모드나 아주 느린 망이면 몰래 받지 않는다 */
export function shouldSkipIdlePreload(
  connection: SaveDataConnection | undefined,
) {
  return (
    !!connection &&
    (connection.saveData === true ||
      connection.effectiveType === "slow-2g" ||
      connection.effectiveType === "2g")
  );
}

/**
 * 첫 화면을 그린 뒤 놀고 있을 때 자주 여는 화면을 하나씩 받는다.
 * 돌려받는 함수로 취소한다.
 */
export function preloadOnIdle(
  loaders: Loader[] = IDLE_LOADERS,
  connection: SaveDataConnection | undefined = typeof navigator === "undefined"
    ? undefined
    : (navigator as Navigator & { connection?: SaveDataConnection }).connection,
) {
  if (shouldSkipIdlePreload(connection)) return () => undefined;
  const idle = (cb: () => void): number =>
    typeof requestIdleCallback === "function"
      ? requestIdleCallback(cb)
      : Number(globalThis.setTimeout(cb, 200));
  const cancelIdle = (handle: number) =>
    typeof cancelIdleCallback === "function"
      ? cancelIdleCallback(handle)
      : globalThis.clearTimeout(handle);
  let handle: number | undefined;
  let cancelled = false;
  let index = 0;
  const next = () => {
    if (cancelled || index >= loaders.length) return;
    const loader = loaders[index++]!;
    void loader()
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) handle = idle(next);
      });
  };
  handle = idle(next);
  return () => {
    cancelled = true;
    if (handle !== undefined) cancelIdle(handle);
  };
}

const RELOAD_KEY = "checkin:chunk-reload";

const RELOAD_GUARD_MS = 10_000;

/**
 * 새로 배포되면 옛 조각 주소가 사라져 `import()`가 실패한다.
 * 그때 새로고침해 새 조각 주소를 받는다. 10초 안에 또 실패하면(새로고침해도 안 되면) 오류 화면으로 둔다.
 */
export function handleChunkLoadFailure(
  storage: Pick<Storage, "getItem" | "setItem">,
  reload: () => void,
  now = Date.now(),
) {
  try {
    const last = Number(storage.getItem(RELOAD_KEY));
    if (last && now - last < RELOAD_GUARD_MS) return false;
    storage.setItem(RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  reload();
  return true;
}
