import { assertCanWrite } from "./demo/write-guard";
import { supabase } from "./supabase";

interface NewArticle {
  id: string;
  // DB 컬럼은 NULL 을 허용한다. 조건에서도 NULL 과 일치해야 한다
  updated_at: string | null;
  content_html: string | null;
  content_markdown: string;
}

/**
 * 새 글 등록 직후, 올린 이미지 주소로 본문을 바꿔 저장한다.
 *
 * 글을 INSERT 한 시점의 `updated_at`을 조건으로 건다. 그사이 같은 글의 원문 다시 가져오기가
 * 끝났다면(#216) 갱신 시각이 달라져 이 UPDATE 는 아무 행도 바꾸지 않는다. 늦은 치환이 새 본문을 덮지 않는다.
 * 저장하면 갱신 시각도 바꿔서, 이 글의 본문을 읽고 있던 다시 가져오기도 충돌로 처리된다.
 */
export async function saveUploadedImages(
  article: NewArticle,
  urlMap: Map<string, string>,
): Promise<boolean> {
  assertCanWrite();
  let content_html = article.content_html ?? "";
  let content_markdown = article.content_markdown ?? "";
  for (const [original, uploaded] of urlMap) {
    content_html = content_html.replaceAll(
      `src="${original}"`,
      `src="${uploaded}"`,
    );
    content_markdown = content_markdown.replaceAll(
      `](${original})`,
      `](${uploaded})`,
    );
  }

  const update = supabase
    .from("checkin_retrospectives")
    .update({
      content_html,
      content_markdown,
      updated_at: new Date().toISOString(),
    })
    .eq("id", article.id);
  const { error } = await (article.updated_at === null
    ? update.is("updated_at", null)
    : update.eq("updated_at", article.updated_at));
  // 동시 갱신으로 조건에 맞는 행이 없으면 새 본문을 그대로 둔다.
  return !error;
}
