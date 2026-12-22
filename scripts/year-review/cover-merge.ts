// 표지 사진 선택 파일과 1년 요약 한 줄 파일을 사람별 행에 합친다 (#395, V153). upload.ts --cover가 쓴다.
// 파일에 없는 멤버는 그대로 둔다. 문제가 하나라도 있으면 부르는 쪽이 아무것도 쓰지 않는다.
import type { CoverPiece } from "../../src/lib/checkout-cover.ts";
import type { YearReviewPerson } from "../../src/lib/year-review.ts";

/** 사진 고르기 도구가 내보낸 파일. slot이 자리 순서(1 = 왼쪽 위 큰 자리) */
export interface CoverPicks {
  year: number;
  people: {
    memberId: string;
    who: string;
    photos: {
      slot: number;
      id: string;
      storagePath: string;
      uploaded?: boolean;
      /** 올릴 파일. 상대 경로면 --assets-root 기준 */
      localFile?: string;
      /** 잘릴 때 남길 초점(가로·세로 0~100%). 없으면 가운데 */
      focus?: { x: number; y: number };
    }[];
  }[];
}

/** owner가 검토한 1년 요약 한 줄 */
export interface CoverLines {
  year: number;
  people: { memberId: string; who: string; coverLine: string }[];
}

export const MAX_COVER_PHOTOS = 4;
export const MAX_COVER_LINE = 60;

export function mergeCover(
  rows: YearReviewPerson[],
  picks: CoverPicks,
  lines: CoverLines | null,
  year: number,
) {
  const problems: string[] = [];
  const known = new Set(rows.map((r) => r.memberId));
  const photoPath = new RegExp(
    `^year-review/${year}/cover/[0-9a-f]{64}\\.jpg$`,
  );
  for (const [name, file] of [
    ["사진 선택", picks],
    ["한 줄", lines],
  ] as const) {
    if (!file) continue;
    if (file.year !== year)
      problems.push(`${name} 파일의 year(${file.year})가 ${year}가 아니에요`);
    const ids = file.people.map((p) => p.memberId);
    if (new Set(ids).size !== ids.length)
      problems.push(`${name} 파일에 같은 멤버가 두 번 있어요`);
    for (const p of file.people)
      if (!known.has(p.memberId))
        problems.push(
          `${name} 파일의 ${p.who}(${p.memberId})는 사람별 행이 없어요`,
        );
  }

  const covers = new Map<string, CoverPiece[]>();
  const photos: NonNullable<CoverPicks["people"][number]["photos"]> = [];
  for (const p of picks.people) {
    if (p.photos.length > MAX_COVER_PHOTOS)
      problems.push(`${p.who}: 사진이 ${MAX_COVER_PHOTOS}장을 넘어요`);
    const slots = p.photos.map((x) => x.slot);
    if (new Set(slots).size !== slots.length)
      problems.push(`${p.who}: 같은 자리에 사진이 둘이에요`);
    for (const x of p.photos)
      if (!photoPath.test(x.storagePath))
        problems.push(`${p.who}: 표지 경로가 아니에요 (${x.storagePath})`);
    for (const x of p.photos)
      if (
        x.focus &&
        ![x.focus.x, x.focus.y].every(
          (v) => Number.isFinite(v) && v >= 0 && v <= 100,
        )
      )
        problems.push(`${p.who}: 초점은 0~100%여야 해요 (${x.storagePath})`);
    const sorted = [...p.photos].sort((a, b) => a.slot - b.slot);
    photos.push(...sorted);
    covers.set(
      p.memberId,
      sorted.map((x) => ({
        kind: "photo",
        src: x.storagePath,
        size: "large",
        ...(x.focus ? { focus: { x: x.focus.x, y: x.focus.y } } : {}),
      })),
    );
  }

  const coverLines = new Map<string, string>();
  for (const p of lines?.people ?? []) {
    const text = p.coverLine.trim();
    if (!text) problems.push(`${p.who}: 한 줄이 비어 있어요`);
    else if ([...text].length > MAX_COVER_LINE)
      problems.push(`${p.who}: 한 줄이 ${MAX_COVER_LINE}자를 넘어요`);
    coverLines.set(p.memberId, text);
  }

  const merged = rows.map((r) => {
    const cover = covers.get(r.memberId);
    const coverLine = coverLines.get(r.memberId);
    if (cover === undefined && coverLine === undefined) return r;
    return {
      ...r,
      ...(cover === undefined ? {} : { cover }),
      ...(coverLine === undefined ? {} : { coverLine }),
    };
  });
  return { rows: merged, photos, problems };
}
