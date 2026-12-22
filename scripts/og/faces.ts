// 링크 미리보기 이미지의 "모임" 격자용 얼굴 마크업을 만든다 (render.mjs가 esbuild로 묶어 부른다).
// 데이터(달별 기분 목록)는 저장소에 두지 않는다. render.mjs가 로컬 파일에서 받아 넘긴다.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import EmotionBlob from "../../src/components/EmotionBlob";
import { getArticleAvatar } from "../../src/lib/avatar";
import type { AvatarConfig } from "../../src/types";

/**
 * 달마다(1~11월) 그달 글의 얼굴을 쌓은 열 마크업.
 * 공개 이미지라 누가 쓴 얼굴인지 드러나지 않게 같은 달 안 순서를 고정 시드로 섞고, 내 글 표시는 두지 않는다.
 */
export function renderGrid(
  months: (AvatarConfig | null)[][],
  size: number,
): string {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return months
    .map((posts) => {
      const faces = posts.map((avatar) =>
        renderToStaticMarkup(
          createElement(EmotionBlob, {
            avatar: getArticleAvatar(avatar),
            size,
          }),
        ),
      );
      for (let i = faces.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [faces[i], faces[j]] = [faces[j]!, faces[i]!];
      }
      return `<div class="col">${faces.map((svg) => `<span>${svg}</span>`).join("")}</div>`;
    })
    .join("");
}
