// 이미지 한 장을 내려받아 checkin-images 버킷에 올린다 (#216)
//
// upload-image(브라우저가 한 장씩 부름)와 parse-content 의 원문 다시 가져오기가 같은 검증·업로드 경로를 쓴다.
// 호출자 인증은 각 함수가 먼저 끝낸다. 여기서는 URL 검증(SSRF)과 다운로드·Storage 업로드만 한다.

import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "checkin-images";

const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/avif": ".avif",
};

/**
 * SSRF 방지: http/https 스킴만 허용하고, 사설 IP 대역 차단
 */
export function validateImageUrl(
  raw: string,
): { ok: true; url: URL } | { ok: false; reason: string } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "유효하지 않은 URL입니다" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "http 또는 https URL만 허용됩니다" };
  }

  const hostname = url.hostname.toLowerCase();

  // localhost / loopback
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1"
  ) {
    return { ok: false, reason: "허용되지 않는 URL입니다" };
  }

  // IPv4 사설 대역 (10.x, 172.16-31.x, 192.168.x, 169.254.x)
  const ipv4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a === 0
    ) {
      return { ok: false, reason: "허용되지 않는 URL입니다" };
    }
  }

  return { ok: true, url };
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type StoreImageResult =
  | { ok: true; path: string; storage_url: string }
  // status 400: 주소 검증 실패 / 500: 내려받기·업로드 실패
  | { ok: false; status: 400 | 500; error: string };

/** 이미지 주소를 검증하고 내려받아 `images/{userId}/{시각}-{sha256(주소)}{확장자}` 로 올린다 */
export async function storeImage(
  admin: SupabaseClient,
  userId: string,
  imageUrl: string,
): Promise<StoreImageResult> {
  const validation = validateImageUrl(imageUrl);
  if (!validation.ok) {
    return { ok: false, status: 400, error: validation.reason };
  }

  try {
    const response = await fetch(validation.url.toString());
    if (!response.ok) {
      return {
        ok: false,
        status: 500,
        error: `이미지 fetch 실패: ${response.status}`,
      };
    }

    const contentType =
      response.headers.get("Content-Type")?.split(";")[0].trim() ?? "";
    const ext = CONTENT_TYPE_TO_EXT[contentType] ?? ".jpg";
    const arrayBuffer = await response.arrayBuffer();

    const path = `images/${userId}/${Date.now()}-${await sha256Hex(imageUrl)}${ext}`;
    const { error } = await admin.storage
      .from(BUCKET)
      .upload(path, arrayBuffer, { contentType, upsert: true });
    if (error) {
      return {
        ok: false,
        status: 500,
        error: `스토리지 업로드 실패: ${error.message}`,
      };
    }

    const { data } = admin.storage.from(BUCKET).getPublicUrl(path);
    return { ok: true, path, storage_url: data.publicUrl };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "알 수 없는 오류",
    };
  }
}

/** 올렸던 파일을 지운다. 실패해도 던지지 않는다 (정리는 최선) */
export async function removeImages(
  admin: SupabaseClient,
  paths: string[],
): Promise<void> {
  if (paths.length === 0) return;
  try {
    await admin.storage.from(BUCKET).remove(paths);
  } catch {
    // 남은 파일은 고아가 될 뿐 글에는 영향이 없다
  }
}
