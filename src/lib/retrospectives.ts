import type {
  Retrospective,
  RetrospectiveBody,
  RetrospectiveEngagement,
} from "../types";
import { assertCanWrite } from "./demo/write-guard";
import { IS_DEMO } from "./demo/mode";
import { supabase } from "./supabase";

// 글 목록은 카드·달력·프로필이 쓰는 칸만 받는다. 본문 두 칸은 빼고 미리보기 칸(#277)을 받는다 (#278)
const LIST_COLUMNS =
  "id, member_id, title, source_url, source_type, content_type, parse_status, preview, session, presentation_order, avatar, created_at, updated_at, checkin_members!member_id(nickname, avatar_url)";
const BODY_COLUMNS = "id, content_html, content_markdown";

export async function fetchRetrospectiveList(): Promise<Retrospective[]> {
  if (IS_DEMO)
    return (await import("../demo/retrospectives")).DEMO_RETROSPECTIVES;
  const { data, error } = await supabase
    .from("checkin_retrospectives")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .overrideTypes<Retrospective[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchRetrospectiveEngagement() {
  if (IS_DEMO) {
    return {
      data: (await import("../demo/engagement")).DEMO_ENGAGEMENT,
      error: null,
      count: null,
      status: 200,
      statusText: "OK",
    };
  }
  return supabase
    .from("checkin_retrospective_engagement")
    .select("*")
    .overrideTypes<RetrospectiveEngagement[], { merge: false }>();
}

// 읽기 화면이나 미리 받기가 필요한 글의 본문만 받는다
export async function fetchRetrospectiveBody(
  id: string,
): Promise<RetrospectiveBody> {
  if (IS_DEMO) {
    const { DEMO_RETROSPECTIVE_BODIES } =
      await import("../demo/retrospectives");
    if (!Object.hasOwn(DEMO_RETROSPECTIVE_BODIES, id)) {
      throw new Error("글을 찾을 수 없어요.");
    }
    return DEMO_RETROSPECTIVE_BODIES[id]!;
  }
  const { data, error } = await supabase
    .from("checkin_retrospectives")
    .select(BODY_COLUMNS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<RetrospectiveBody | null, { merge: false }>();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("글을 찾을 수 없어요.");
  return data;
}

export type RetrospectiveBodyState = RetrospectiveBody | "error" | undefined;

export function canPrefetchRetrospectiveBody(): boolean {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return !connection?.saveData;
}

// AppSession마다 새로 만든다. 진행 중인 요청도 공유하고 실패한 미리 받기는 다시 시도할 수 있다.
// useSyncExternalStore로 읽는다(`subscribe`·`get`). 지금 읽는 글(`watch`)이 바뀔 때만 알려서,
// 뒤에서 받은 다른 글 때문에 읽는 화면이 다시 그려지지 않게 한다.
export function createRetrospectiveBodyCache() {
  type Pending = { promise: Promise<void>; showError: boolean };
  const pending = new Map<string, Pending>();
  const ready = new Map<string, RetrospectiveBody>();
  const failed = new Set<string>();
  const listeners = new Set<() => void>();
  let watched: string | null = null;

  const notify = (id: string) => {
    if (id !== watched) return;
    for (const listener of [...listeners]) listener();
  };

  const load = (id: string, showError = true): Promise<void> => {
    if (ready.has(id)) return Promise.resolve();
    const cached = pending.get(id);
    if (cached) {
      if (showError && !cached.showError) {
        cached.showError = true;
        if (failed.delete(id)) notify(id);
      }
      return cached.promise;
    }

    if (showError && failed.delete(id)) notify(id);
    const entry: Pending = {
      showError,
      promise: fetchRetrospectiveBody(id).then(
        (body) => {
          if (pending.get(id) !== entry) return;
          pending.delete(id);
          ready.set(id, body);
          notify(id);
        },
        () => {
          if (pending.get(id) !== entry) return;
          pending.delete(id);
          if (!entry.showError) return;
          failed.add(id);
          notify(id);
        },
      ),
    };
    pending.set(id, entry);
    return entry.promise;
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get(id: string): RetrospectiveBodyState {
      return ready.get(id) ?? (failed.has(id) ? "error" : undefined);
    },
    // 읽는 글이 바뀔 때 부른다(없으면 null)
    watch(id: string | null) {
      watched = id;
      // 화면을 그린 뒤 이 글이 도착했을 수 있다. 구독자가 값이 달라졌는지 비교한다
      if (id && (ready.has(id) || failed.has(id))) notify(id);
    },
    load,
    async prefetch(id: string) {
      if (canPrefetchRetrospectiveBody()) await load(id, false);
    },
    replace(body: RetrospectiveBody) {
      // 먼저 시작된 요청이 새 본문을 덮지 않게 한다.
      pending.delete(body.id);
      failed.delete(body.id);
      ready.set(body.id, body);
      notify(body.id);
    },
    remove(id: string) {
      pending.delete(id);
      failed.delete(id);
      ready.delete(id);
      notify(id);
    },
    clear() {
      pending.clear();
      failed.clear();
      ready.clear();
    },
  };
}

// 글을 지우고 지운 글의 본문을 돌려받는다. 본문에서 저장소 이미지 경로를 찾아 함께 지운다
export async function deleteRetrospective(
  id: string,
): Promise<RetrospectiveBody> {
  assertCanWrite();
  const { data, error } = await supabase
    .from("checkin_retrospectives")
    .delete()
    .eq("id", id)
    .select(BODY_COLUMNS)
    .overrideTypes<RetrospectiveBody[], { merge: false }>();
  if (error) throw new Error(error.message);
  const [deleted] = data;
  if (!deleted) throw new Error("삭제한 글이 없어요.");
  return deleted;
}
