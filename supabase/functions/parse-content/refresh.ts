// 링크로 등록한 글의 본문 갱신 (#216)
//
// 클라이언트는 글 ID만 보낸다. 원문 주소·글쓴이·종류는 DB에 저장된 값만 믿는다.
// `ok` 본문과 새 이미지가 모두 준비됐을 때만 같은 행의 본문·파싱 상태·갱신 시각을 한 번에 바꾼다.
// 그 밖의 결과(추출 실패·degraded·이미지 실패·DB 오류·동시 수정)는 기존 본문을 그대로 둔다.
//
// 응답: 성공 `{ success: true, data: 갱신된 글 }`, 실패 `{ success: false, error_code, message, retryable }`.
//   400·403·404(요청 문제, retryable false) / 200(원문·이미지 때문에 반영 못 함) / 409(동시 수정, 재시도 가능) / 500(저장 오류, 재시도 가능)

import type { SupabaseClient } from "@supabase/supabase-js";
import { json } from "../_shared/http.ts";
import { removeImages, storeImage } from "../_shared/image-upload.ts";
import { type AttemptInput, recordAttempt } from "./attempts.ts";
import { ParseError } from "./errors.ts";
import { extractUrls, replaceImageUrls } from "./image-processor.ts";
import { createAnthropicLlm } from "./llm-fallback.ts";
import {
  llmNote,
  type PipelineResult,
  ruleNote,
  runPipeline,
} from "./pipeline.ts";
import { DEGRADED_BELOW } from "./quality.ts";
import { createSupabaseRules } from "./rules.ts";
import { validateSourceUrl } from "./url-utils.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RefreshContext {
  // 호출자 JWT 로 만든 클라이언트. 글 조회·UPDATE 는 이 클라이언트라 RLS(R3)가 그대로 적용된다
  asUser: SupabaseClient;
  admin: SupabaseClient;
  userId: string;
  articleId: unknown;
}

function failure(
  status: number,
  error_code: string,
  message: string,
  retryable: boolean,
  articleId?: string,
): Response {
  return json(status, {
    success: false,
    error_code,
    message,
    retryable,
    article_id: articleId ?? null,
  });
}

/** 성공한 경우의 attempts 필드. 실패 행에도 파이프라인이 알아낸 값은 남긴다 */
function pipelineFields(parsed: PipelineResult): Partial<AttemptInput> {
  const common = {
    fetch_attempts: parsed.fetch_attempts,
    llm: parsed.llm?.usage,
    note: parsed.rule ? ruleNote(parsed.rule) : undefined,
  };
  if (!parsed.ok) return common;
  return {
    ...common,
    content_chars: parsed.content_chars,
    tier: parsed.tier,
    quality_score: parsed.quality_score,
    quality_flags: parsed.quality_flags,
  };
}

const withNote = (fields: Partial<AttemptInput>, note: string) => ({
  ...fields,
  note: [fields.note, note].filter(Boolean).join("; "),
});

export async function refreshArticle(ctx: RefreshContext): Promise<Response> {
  const { asUser, admin, userId, articleId } = ctx;
  if (typeof articleId !== "string" || !UUID.test(articleId)) {
    return failure(400, "INVALID_REQUEST", "글 ID가 올바르지 않아요", false);
  }

  const { data: row, error: readError } = await asUser
    .from("checkin_retrospectives")
    .select("id, member_id, content_type, source_url, updated_at")
    .eq("id", articleId)
    .maybeSingle();
  if (readError) {
    return failure(500, "STORE_FAILED", "글을 불러오지 못했어요", true);
  }
  if (!row) return failure(404, "NOT_FOUND", "글을 찾을 수 없어요", false);
  if (row.member_id !== userId) {
    return failure(403, "FORBIDDEN", "내 글만 다시 가져올 수 있어요", false);
  }
  if (row.content_type !== "url") {
    return failure(
      400,
      "NOT_LINK_ARTICLE",
      "링크로 등록한 글이 아니에요",
      false,
    );
  }
  const sourceUrl: string | null = row.source_url;
  if (!sourceUrl || !validateSourceUrl(sourceUrl).ok) {
    return failure(
      400,
      "INVALID_URL",
      "저장된 원문 주소를 쓸 수 없어요",
      false,
    );
  }

  const startedAt = performance.now();
  const elapsed = () => Math.round(performance.now() - startedAt);
  const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
  const parsed = await runPipeline(sourceUrl, {
    fetch,
    llm: anthropicKey
      ? createAnthropicLlm({ apiKey: anthropicKey, fetch })
      : undefined,
    rules: createSupabaseRules(admin),
  });

  // 시도 1회 = 1행. 본문을 지킨 이유는 error 필드, 새 파싱 결과는 status·tier 등으로 남긴다
  const record = (
    status: AttemptInput["status"],
    note: string,
    error?: ParseError,
  ) =>
    recordAttempt(admin, {
      trigger: "user",
      source_url: sourceUrl,
      source_type: parsed.source_type,
      status,
      retrospective_id: articleId,
      error,
      duration_ms: elapsed(),
      ...withNote(pipelineFields(parsed), note),
    });

  if (!parsed.ok) {
    await record("failed", "refresh=kept", parsed.error);
    return failure(
      200,
      parsed.error.code,
      parsed.error.message,
      parsed.error.kind === "transient",
      articleId,
    );
  }
  if (parsed.status !== "ok") {
    const error = new ParseError(
      "quality",
      "LOW_QUALITY",
      "structural",
      "원문을 제대로 읽지 못해 기존 본문을 그대로 뒀어요",
      `score=${parsed.quality_score} (<${DEGRADED_BELOW}) flags=${(
        parsed.quality_flags ?? []
      ).join(",")}` + (parsed.llm ? `; ${llmNote(parsed.llm)}` : ""),
    );
    await record("degraded", "refresh=kept", error);
    return failure(200, error.code, error.message, false, articleId);
  }

  // 새 이미지를 먼저 모두 올린다. data:·상대 경로처럼 내려받을 수 없는 주소는 손대지 않는다
  const imageUrls = extractUrls(
    parsed.content_html,
    parsed.content_markdown,
  ).filter((url) => /^https?:\/\//i.test(url));
  const uploads = await Promise.all(
    imageUrls.map((url) => storeImage(admin, userId, url)),
  );
  const uploadedPaths = uploads.flatMap((u) => (u.ok ? [u.path] : []));
  const firstFailure = uploads.find((u) => !u.ok);
  if (firstFailure && !firstFailure.ok) {
    await removeImages(admin, uploadedPaths);
    const error = new ParseError(
      "store",
      "IMAGE_FAILED",
      "transient",
      "이미지를 준비하지 못해 기존 본문을 그대로 뒀어요",
      `${
        uploads.length - uploadedPaths.length
      }/${uploads.length} failed: ${firstFailure.error}`,
    );
    await record("failed", "refresh=kept", error);
    return failure(200, error.code, error.message, true, articleId);
  }

  const urlMap = new Map<string, string>();
  uploads.forEach((u, i) => u.ok && urlMap.set(imageUrls[i], u.storage_url));
  const next = replaceImageUrls(
    parsed.content_html,
    parsed.content_markdown,
    urlMap,
  );

  // 읽었던 버전(updated_at, NULL 포함)과 같을 때만 바꾼다. 늦게 끝난 요청이 먼저 저장된 결과를 덮지 못한다
  let update = asUser
    .from("checkin_retrospectives")
    .update({
      ...next,
      parse_status: "ok",
      updated_at: new Date().toISOString(),
    })
    .eq("id", articleId)
    .eq("member_id", userId)
    .eq("content_type", "url")
    .eq("source_url", sourceUrl);
  update =
    row.updated_at === null
      ? update.is("updated_at", null)
      : update.eq("updated_at", row.updated_at);
  const { data: saved, error: saveError } = await update.select();

  if (saveError) {
    const error = new ParseError(
      "store",
      "STORE_FAILED",
      "transient",
      "글을 저장하지 못해 기존 본문을 그대로 뒀어요",
      saveError.message,
    );
    // DB 가 오류를 돌려줬으면(코드 있음) 저장되지 않았다. 코드가 없으면 저장됐을 수도 있어 파일을 보존한다
    if (saveError.code) await removeImages(admin, uploadedPaths);
    await record("failed", "refresh=kept", error);
    return failure(500, error.code, error.message, true, articleId);
  }
  if (!saved || saved.length === 0) {
    const error = new ParseError(
      "store",
      "CONFLICT",
      "transient",
      "그사이 글이 바뀌어서 반영하지 않았어요. 다시 시도해 주세요",
      "updated_at changed or row no longer matches",
    );
    await removeImages(admin, uploadedPaths);
    await record("failed", "refresh=kept", error);
    return failure(409, error.code, error.message, true, articleId);
  }

  await record("ok", "refresh=replaced");
  return json(200, { success: true, data: saved[0] });
}
