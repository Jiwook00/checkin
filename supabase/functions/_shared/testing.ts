// deno test 공용 모의 도구 (#146). 함수 코드는 import 하지 않는다
//
// 외부 호출은 전역 fetch 를 바꿔서 막는다. 테스트는 --allow-net 없이 돌아서, 여기서 가로채지 못한 요청은
// 권한 오류로 실패한다. 실제 Supabase·디스코드·GitHub·Claude 로 요청이 나갈 길이 없다

export interface RecordedCall {
  method: string;
  url: string;
  headers: Headers;
  body: string;
}

/** URL·메서드로 응답을 고른다. undefined 를 돌려주면 "예상하지 못한 요청"으로 테스트가 실패한다 */
export type Route = (call: RecordedCall) => Response | undefined;

export interface FakeFetch {
  calls: RecordedCall[];
  /** 예상하지 못한 요청. 비어 있어야 한다 */
  unexpected: RecordedCall[];
  restore(): void;
}

export function installFakeFetch(route: Route): FakeFetch {
  const original = globalThis.fetch;
  const calls: RecordedCall[] = [];
  const unexpected: RecordedCall[] = [];

  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const call: RecordedCall = {
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: req.body ? await req.text() : "",
    };
    calls.push(call);
    const res = route(call);
    if (res) return res;
    unexpected.push(call);
    throw new TypeError(`예상하지 못한 요청: ${call.method} ${call.url}`);
  };

  return {
    calls,
    unexpected,
    restore() {
      globalThis.fetch = original;
    },
  };
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Deno.serve 에 넘긴 핸들러를 가로챈다. 함수의 index.ts 를 import 하기 전에 부른다 */
export async function captureServeHandler(
  load: () => Promise<unknown>,
): Promise<(req: Request) => Promise<Response>> {
  const original = Deno.serve;
  let captured: ((req: Request) => Response | Promise<Response>) | null = null;
  // deno-lint-ignore no-explicit-any
  (Deno as any).serve = (
    handler: (req: Request) => Response | Promise<Response>,
  ) => {
    captured = handler;
    return { finished: Promise.resolve(), shutdown: () => Promise.resolve() };
  };
  try {
    await load();
  } finally {
    // deno-lint-ignore no-explicit-any
    (Deno as any).serve = original;
  }
  if (!captured) throw new Error("Deno.serve 가 불리지 않았다");
  const handler: (req: Request) => Response | Promise<Response> = captured;
  return async (req) => await handler(req);
}
