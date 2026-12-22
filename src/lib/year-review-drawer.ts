// 서랍 칸 바꾸기 (V158): 사람의 한 선반을 입력 파일대로 갈아 끼운다. scripts/year-review/upload.ts --drawer가 쓴다.
// 입력 파일(가게·음식·곡 이름과 사진)은 저장소가 공개라 local에만 둔다. 이 파일은 규칙만 안다.
import type { YearReviewShelf } from "./year-review.ts";

export interface DrawerInput {
  year: number;
  people: {
    who: string;
    shelves: {
      key: string;
      // 이 선반의 그 사람 칸 전부. 비면 그 사람 칸을 비운다
      items: {
        name: string;
        sub?: string;
        // 이름을 바꾸는 칸이면 기존 칸의 이름. 그 칸의 달·글 정보를 살린다
        from?: string;
        // 달을 알면 1~12. 같은 이름의 기존 칸이 있으면 그 칸의 달을 쓴다
        month?: number;
        // 스토리지 경로 year-review/<해>/drawer/<64자 16진>.jpg
        image: string;
      }[];
    }[];
  }[];
}

export const MAX_DRAWER_ITEMS = 12;

export function mergeDrawer(
  shelves: YearReviewShelf[],
  people: string[],
  input: DrawerInput,
  year: number,
  publicUrl: (storagePath: string) => string,
) {
  const problems: string[] = [];
  const photos: string[] = [];
  const photoPath = new RegExp(
    `^year-review/${year}/drawer/[0-9a-f]{64}\\.jpg$`,
  );
  if (input.year !== year)
    problems.push(`입력의 year(${input.year})가 ${year}가 아니에요`);
  const whos = input.people.map((p) => p.who);
  if (new Set(whos).size !== whos.length)
    problems.push("같은 멤버가 두 번 있어요");

  let next = shelves.map((s) => ({ ...s, items: [...s.items] }));
  for (const p of input.people) {
    if (!people.includes(p.who)) {
      problems.push(`${p.who}는 ${year} 멤버 목록에 없어요`);
      continue;
    }
    const keys = p.shelves.map((s) => s.key);
    if (new Set(keys).size !== keys.length)
      problems.push(`${p.who}: 같은 선반이 두 번 있어요`);
    for (const sh of p.shelves) {
      const target = next.find((s) => s.key === sh.key);
      if (!target) {
        problems.push(`${p.who}: 없는 선반이에요 (${sh.key})`);
        continue;
      }
      if (sh.items.length > MAX_DRAWER_ITEMS)
        problems.push(
          `${p.who}/${sh.key}: 칸이 ${MAX_DRAWER_ITEMS}개를 넘어요`,
        );
      const names = new Set<string>();
      const old = target.items.filter((i) => i.entry.who === p.who);
      const made = sh.items.map((it, index) => {
        const where = `${p.who}/${sh.key} ${index + 1}번째`;
        const name = it.name.trim();
        if (!name) problems.push(`${where}: 이름이 비었어요`);
        else if (names.has(name))
          problems.push(`${where}: 이름이 겹쳐요 (${name})`);
        names.add(name);
        if (!photoPath.test(it.image))
          problems.push(`${where}: 사진 경로가 아니에요 (${it.image})`);
        else photos.push(it.image);
        if (
          it.month !== undefined &&
          !(Number.isInteger(it.month) && it.month >= 1 && it.month <= 12)
        )
          problems.push(`${where}: 달은 1~12여야 해요 (${it.month})`);
        const same = old.find((o) => o.name === (it.from ?? name));
        const sub = it.sub?.trim();
        return {
          name,
          ...(sub ? { sub } : {}),
          meta: same?.meta ?? "",
          entry: {
            retroId: same?.entry.retroId ?? "",
            who: p.who,
            month: same?.entry.month ?? it.month ?? 0,
            title: same?.entry.title ?? "",
            excerpt: same?.entry.excerpt ?? "",
            images: [publicUrl(it.image)],
          },
        };
      });
      next = next.map((s) =>
        s.key === sh.key
          ? {
              ...s,
              items: [...s.items.filter((i) => i.entry.who !== p.who), ...made],
            }
          : s,
      );
    }
  }
  return { shelves: next, photos: [...new Set(photos)], problems };
}
