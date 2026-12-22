// 서랍 사진 한 장을 올릴 JPEG로 만든다 (macOS sips·ffmpeg 필요, cover-draft.ts와 같은 방식)
//   sips로 JPEG 변환·긴 변 1600px → ffmpeg로 GPS·카메라 메타데이터 제거 → 크기 검사
const MAX_BYTES = 20 * 1024 * 1024;
export type DrawerPhoto =
  | { bytes: Uint8Array; sha: string; width: number; height: number }
  | { reason: string };

const run = (command: string, args: string[]) =>
  new Deno.Command(command, {
    args,
    stdout: "piped",
    stderr: "null",
  }).output();

export async function prepareDrawerPhoto(file: string): Promise<DrawerPhoto> {
  const stat = await Deno.stat(file).catch(() => null);
  if (!stat?.isFile) return { reason: "파일이 없어요" };
  if (stat.size > MAX_BYTES) return { reason: "20MB 초과" };
  const tmp = await Deno.makeTempDir();
  try {
    const probe = await run("sips", [
      "-g",
      "pixelWidth",
      "-g",
      "pixelHeight",
      file,
    ]);
    const text = new TextDecoder().decode(probe.stdout);
    const width = Number(text.match(/pixelWidth: (\d+)/)?.[1]);
    const height = Number(text.match(/pixelHeight: (\d+)/)?.[1]);
    if (!probe.success || !width || !height)
      return { reason: "이미지 디코딩 실패" };
    if (Math.min(width, height) < 240) return { reason: "짧은 변 240px 미만" };
    if (Math.max(width, height) / Math.min(width, height) > 3)
      return { reason: "가로세로 비 3:1 초과" };
    const decoded = await run("sips", [
      "-s",
      "format",
      "jpeg",
      "-Z",
      "1600",
      file,
      "--out",
      `${tmp}/decoded.jpg`,
    ]);
    if (!decoded.success) return { reason: "JPEG 변환 실패" };
    const cleaned = await run("ffmpeg", [
      "-loglevel",
      "error",
      "-i",
      `${tmp}/decoded.jpg`,
      "-map_metadata",
      "-1",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      "-y",
      `${tmp}/clean.jpg`,
    ]);
    if (!cleaned.success) return { reason: "메타데이터 제거 실패" };
    const bytes = await Deno.readFile(`${tmp}/clean.jpg`);
    const sha = [
      ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    ]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return { bytes, sha, width, height };
  } finally {
    await Deno.remove(tmp, { recursive: true });
  }
}
