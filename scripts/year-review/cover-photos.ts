const MAX_BYTES = 20 * 1024 * 1024;
type PhotoResult = { refreshed: boolean } | { reason: string };

export async function inspectPhoto(
  url: string,
  download: typeof fetch,
  refresh: () => Promise<string | null>,
  decode: (
    bytes: Uint8Array,
  ) => Promise<{ width: number; height: number } | null>,
): Promise<PhotoResult> {
  async function inspect(src: string): Promise<PhotoResult> {
    let bytes: Uint8Array;
    try {
      const response = await download(src, {
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status !== 200 || !response.body) {
        await response.body?.cancel();
        return { reason: `HTTP ${response.status}` };
      }
      const mime = response.headers.get("content-type") ?? "";
      if (!/^(image\/|application\/octet-stream\b)/i.test(mime)) {
        await response.body.cancel();
        return { reason: "이미지 응답 아님" };
      }
      let received = 0;
      const bounded = response.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, output) {
            received += chunk.length;
            if (received > MAX_BYTES) throw new RangeError();
            output.enqueue(chunk);
          },
        }),
      );
      bytes = new Uint8Array(await new Response(bounded).arrayBuffer());
    } catch (error) {
      return {
        reason: error instanceof RangeError ? "20MB 초과" : "다운로드 실패",
      };
    }
    const dimensions = await decode(bytes);
    if (!dimensions) return { reason: "이미지 디코딩 실패" };
    const { width, height } = dimensions;
    if (Math.min(width, height) < 240) return { reason: "짧은 변 240px 미만" };
    if (Math.max(width, height) / Math.min(width, height) > 3)
      return { reason: "가로세로 비 3:1 초과" };
    return { refreshed: false };
  }

  const original = await inspect(url);
  if (!("reason" in original)) return original;
  const replacement = await refresh();
  if (!replacement) return original;
  const retried = await inspect(replacement);
  return "reason" in retried ? retried : { refreshed: true };
}
