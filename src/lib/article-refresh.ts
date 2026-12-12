import type { Retrospective, RetrospectiveBody } from "../types";
import { parseErrorMessage } from "./parse-errors";
import { assertCanWrite } from "./demo/write-guard";
import { supabase } from "./supabase";

type RefreshedArticle = RetrospectiveBody &
  Pick<Retrospective, "parse_status" | "updated_at">;

type RefreshResponse =
  | { success: true; data: RefreshedArticle }
  | { success: false; error_code: string; retryable: boolean };

export type ArticleRefreshStatus =
  | { phase: "pending" | "success" }
  | { phase: "failure"; message: string };

type RefreshResult = { article: RefreshedArticle } | { message: string };

function failureMessage(
  status: number | undefined,
  failure: Extract<RefreshResponse, { success: false }> | undefined,
) {
  if (status === 401) return "세션이 만료됐어요. 다시 로그인해 주세요.";
  if (status === 403) return "이 글을 다시 가져올 권한이 없어요.";
  if (status === 404) return "글을 찾을 수 없어요. 목록에서 확인해 주세요.";
  if (status === 409) {
    return "그사이 글이 바뀌었어요. 잠시 뒤 다시 시도해 주세요.";
  }
  if (status === 400) {
    return "원문을 다시 가져올 수 없는 글이에요. 원문 주소를 확인해 주세요.";
  }
  if (status === 500) return parseErrorMessage("STORE_FAILED");
  if (!failure) return parseErrorMessage("UNREACHABLE");
  if (failure.retryable) {
    return failure.error_code === "IMAGE_FAILED"
      ? "이미지를 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요."
      : "원문을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.";
  }
  return "원문을 읽지 못했어요. 원문을 확인한 뒤 다시 가져와 주세요.";
}

export async function refreshArticle(id: string): Promise<RefreshResult> {
  assertCanWrite();
  const { data, response } = await supabase.functions.invoke<RefreshResponse>(
    "parse-content",
    { body: { article_id: id } },
  );
  if (response?.ok && data?.success === true && data.data?.id === id) {
    return { article: data.data };
  }

  // 200 파싱 실패는 retryable, 그 외 HTTP 오류는 상태 코드로 안내한다.
  return {
    message: failureMessage(
      response?.status,
      data?.success === false ? data : undefined,
    ),
  };
}
