import { coverPieces } from "../../src/lib/checkout-cover.ts";
import {
  countChars,
  retroPlainText,
  type YearReviewSourcePost,
} from "../../src/lib/year-review.ts";
import { parseNotion } from "../../supabase/functions/parse-content/notion-parser.ts";
import {
  extractNotionPageId,
  validateSourceUrl,
} from "../../supabase/functions/parse-content/url-utils.ts";
import { inspectPhoto } from "./cover-photos.ts";

type Post = YearReviewSourcePost & { sourceUrl: string | null };
type Decision = { size: "use" | "small" | "skip"; reason: string };
type Cache = Awaited<ReturnType<typeof inspectPhoto>>;
type CoverText = { topics: string[]; shelves: string[] };

function images(content: string): string[] {
  const markdown = retroPlainText(content, { keepImages: true });
  return [...markdown.matchAll(/!\[[^\]]*\]\(<?(https?:\/\/[^\s)>]+)>?/g)].map(
    (m) => m[1]!,
  );
}

function notionPage(source: string | null): string | null {
  if (!source) return null;
  const parsed = validateSourceUrl(source);
  return parsed.ok && /(^|\.)notion\.(so|site|com)$/.test(parsed.url.hostname)
    ? extractNotionPageId(source)
    : null;
}

function photoKey(url: string): string {
  const { pathname } = new URL(url);
  const nested = pathname.startsWith("/image/")
    ? decodeURIComponent(pathname.slice(7))
    : url;
  const identity = new URL(nested);
  return identity.hostname + decodeURIComponent(identity.pathname);
}

async function download(
  url: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const checked = validateSourceUrl(String(url));
  if (!checked.ok || checked.url.username || checked.url.password)
    throw new Error("사진 URL 거부");
  return await fetch(checked.url, { ...init, redirect: "error" });
}

async function decode(file: string, bytes: Uint8Array) {
  const tmp = await Deno.makeTempDir();
  const input = `${tmp}/original`;
  const jpeg = `${tmp}/decoded.jpg`;
  const run = (command: string, args: string[]) =>
    new Deno.Command(command, {
      args,
      stdout: "piped",
      stderr: "null",
    }).output();
  try {
    await Deno.writeFile(input, bytes);
    const probe = await run("sips", [
      "-g",
      "pixelWidth",
      "-g",
      "pixelHeight",
      input,
    ]);
    const dimensions = new TextDecoder().decode(probe.stdout);
    const width = Number(dimensions.match(/pixelWidth: (\d+)/)?.[1]);
    const height = Number(dimensions.match(/pixelHeight: (\d+)/)?.[1]);
    if (!probe.success || !width || !height) return null;
    const decoded = await run("sips", [
      "-s",
      "format",
      "jpeg",
      "-Z",
      "1600",
      input,
      "--out",
      jpeg,
    ]);
    if (!decoded.success) return null;
    // sips가 보존한 GPS·카메라 메타데이터를 배포용 JPEG에 옮기지 않는다.
    const cleaned = await run("ffmpeg", [
      "-loglevel",
      "error",
      "-i",
      jpeg,
      "-map_metadata",
      "-1",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      "-y",
      `${tmp}/clean.jpg`,
    ]);
    if (!cleaned.success) return null;
    await Deno.copyFile(`${tmp}/clean.jpg`, file);
    return { width, height };
  } finally {
    await Deno.remove(tmp, { recursive: true });
  }
}

async function json<T>(path: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await Deno.readTextFile(path));
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return fallback;
    throw error;
  }
}

function words(text: string): string[] {
  const counts = new Map<string, number>();
  for (const { segment } of new Intl.Segmenter("ko", {
    granularity: "word",
  }).segment(text)) {
    if (/^[가-힣]{3,}$/.test(segment))
      counts.set(segment, (counts.get(segment) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word);
}

export async function buildCoverDraft(
  out: string,
  year: number,
  posts: Post[],
  coverText: (id: string) => CoverText,
  recheck: boolean,
) {
  for (const command of ["sips", "ffmpeg"]) {
    try {
      await new Deno.Command(command, {
        args: ["-h"],
        stdout: "null",
        stderr: "null",
      }).output();
    } catch (error) {
      if (error instanceof Deno.errors.NotFound)
        throw new Error(`${command}를 설치한 뒤 --cover를 실행하세요.`);
      throw error;
    }
  }
  await Deno.mkdir(`${out}/cover-cache`, { recursive: true });
  await Deno.mkdir(`${out}/cover-assets`, { recursive: true });
  const edits = await json<Record<string, Decision>>(
    `${out}/cover-picks.json`,
    {},
  );
  const nextEdits: Record<string, Decision> = {};
  const draft: Record<string, ReturnType<typeof coverPieces>> = {};
  const uploads = new Map<string, string>();
  const report: string[] = [
    "# 표지 사진 검토",
    "",
    "사진을 확인하고 cover-picks.json의 size와 reason을 고쳐 다시 실행하세요. 화면 캡처는 small 또는 skip을 사용하세요.",
    "같은 멤버의 선택 순서는 JSON 키 순서입니다. use 중 앞의 두 장이 큰 자리에 갑니다.",
    "",
  ];
  const freshPages = new Map<string, Promise<string[]>>();
  const grouped = Map.groupBy(posts, (p) => p.memberId);
  for (const [memberId, memberPosts] of grouped) {
    const used: { src: string; size: "use" | "small" }[] = [];
    const candidates = new Map(
      memberPosts.flatMap((p) =>
        images(p.content).map((url) => [url, p] as const),
      ),
    );
    const checks = await Array.fromAsync(candidates, async ([url, post]) => {
      const id = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url)),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const file = `${out}/cover-assets/${id}.jpg`;
      const cache = `${out}/cover-cache/${id}.json`;
      let result = recheck ? null : await json<Cache | null>(cache, null);
      if (
        result &&
        !("reason" in result) &&
        !(await Deno.stat(file).catch(() => null))
      )
        result = null;
      if (!result) {
        result = await inspectPhoto(
          url,
          download,
          async () => {
            const page = notionPage(post.sourceUrl);
            if (!page) return null;
            if (!freshPages.has(page))
              freshPages.set(
                page,
                parseNotion(page, download)
                  .then((p) => images(p.content_markdown))
                  .catch(() => []),
              );
            const matches = (await freshPages.get(page)!).filter((src) => {
              try {
                return photoKey(src) === photoKey(url);
              } catch {
                return false;
              }
            });
            return matches.find((src) => src !== url) ?? null;
          },
          (bytes) => decode(file, bytes),
        );
        await Deno.writeTextFile(cache, JSON.stringify(result));
        if ("reason" in result) await Deno.remove(file).catch(() => {});
      }
      const key = `${memberId}/${id}`;
      const edit = edits[key] ??
        edits[id] ?? { size: "skip", reason: "owner 검토 전" };
      return { id, url, post, edit, result };
    });
    report.push(`## ${memberPosts[0]!.nickname}`, "");
    // 검토 파일의 순서대로 선택 우선순위를 둔다.
    const priority = new Map(Object.keys(edits).map((id, i) => [id, i]));
    const rank = (id: string) =>
      priority.get(`${memberId}/${id}`) ?? priority.get(id) ?? Infinity;
    checks.sort((a, b) => rank(a.id) - rank(b.id));
    for (const { id, url, post, edit, result } of checks) {
      const decisionKey = `${memberId}/${id}`;
      nextEdits[decisionKey] = edit;
      const object = `year-review/${year}/cover/${id}.jpg`;
      const selected =
        !("reason" in result) &&
        (edit.size === "use" || edit.size === "small") &&
        used.length < 8;
      if (selected) {
        used.push({ src: object, size: edit.size as "use" | "small" });
        uploads.set(object, `cover-assets/${id}.jpg`);
      }
      const reason =
        "reason" in result
          ? `${result.reason} · ${edit.reason}`
          : selected
            ? result.refreshed
              ? "원문에서 복구"
              : edit.reason
            : edit.size === "skip"
              ? edit.reason
              : "사진 최대 8장";
      const preview =
        "reason" in result ? "" : ` · [미리보기](cover-assets/${id}.jpg)`;
      report.push(
        `- ${selected ? edit.size : "skip"} · ${post.session} · ${decisionKey} · ${reason}${preview} · [주소](<${url}>)`,
      );
    }
    const plain = memberPosts.map((p) => retroPlainText(p.content));
    const months = [
      ...new Set(memberPosts.map((p) => Number(p.session.slice(5, 7)))),
    ].sort((a, b) => a - b);
    const extracted = memberPosts.map((p) => coverText(p.id));
    const pieces = coverPieces(
      {
        months,
        numbers: [
          `${memberPosts.length}편`,
          `${countChars(plain.join("")).toLocaleString("ko-KR")}자`,
          `${months.length}번`,
        ],
        quotes: plain.map((text) =>
          [...(text.split(/\n/).find((line) => line.trim()) ?? "")]
            .slice(0, 24)
            .join(""),
        ),
        words: words(plain.join("\n")),
        topics: [...new Set(extracted.flatMap((p) => p.topics))],
        shelves: [...new Set(extracted.flatMap((p) => p.shelves))],
      },
      used,
    );
    draft[memberId] = pieces;
    report.push(
      "",
      `조각 ${pieces.length}개 · 선택한 사진 ${used.length}장`,
      "",
    );
  }
  report.push(
    "## Owner 확인 뒤 올릴 파일",
    "",
    ...[...uploads].map(
      ([path, file]) => `- \`${file}\` → \`checkin-images/${path}\``,
    ),
  );
  await Deno.writeTextFile(
    `${out}/cover-picks.json`,
    JSON.stringify(nextEdits, null, 2) + "\n",
  );
  await Deno.writeTextFile(
    `${out}/cover-draft.json`,
    JSON.stringify(draft, null, 2) + "\n",
  );
  await Deno.writeTextFile(`${out}/cover-review.md`, report.join("\n") + "\n");
}
