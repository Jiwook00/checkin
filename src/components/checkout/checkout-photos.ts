import { checkoutCoverPhotos } from "../../lib/checkout-cover";
import type { YearReviewPerson, YearReviewShelf } from "../../lib/year-review";
import { personalDrawers } from "./chapters/connection-data";

type PhotoMember = Pick<YearReviewPerson, "who" | "cover">;

function coverPhotos(
  { cover }: PhotoMember,
  photoUrl: (path: string) => string,
) {
  return checkoutCoverPhotos(cover).map(({ src }) => photoUrl(src));
}

function drawerPhotos(person: PhotoMember, shelves: YearReviewShelf[]) {
  return personalDrawers({ person, shelves }).flatMap(({ items }) =>
    items.flatMap(({ entry }) => entry.images.slice(0, 1)),
  );
}

function loadPhoto(url: string, priority: "high" | "low", signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const image = new Image();
    function finish() {
      image.onload = image.onerror = null;
      signal.removeEventListener("abort", cancel);
      resolve();
    }
    function cancel() {
      finish();
      image.removeAttribute("src");
    }
    image.onload = image.onerror = finish;
    signal.addEventListener("abort", cancel, { once: true });
    image.fetchPriority = priority;
    image.src = url;
  });
}

export function startCheckoutPhotos(
  person: PhotoMember,
  photoUrl: (path: string) => string,
  signal: AbortSignal,
) {
  const seen = new Set<string>();
  function load(url: string, priority: "high" | "low") {
    const key = new URL(url, document.baseURI).href;
    if (seen.has(key)) return;
    seen.add(key);
    return loadPhoto(url, priority, signal);
  }
  const cover = Promise.all(
    coverPhotos(person, photoUrl).map((url) => load(url, "high")),
  );
  async function warm(urls: string[]) {
    for (const url of urls) {
      if (signal.aborted) return;
      await load(url, "low");
    }
  }
  return async (
    shelves: YearReviewShelf[],
    otherMembers?: () => Promise<PhotoMember[]>,
  ) => {
    await cover;
    await warm(drawerPhotos(person, shelves));
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean };
      }
    ).connection;
    if (signal.aborted || connection?.saveData || !otherMembers) return;
    const members = await otherMembers();
    for (const member of members) {
      await warm([
        ...coverPhotos(member, photoUrl),
        ...drawerPhotos(member, shelves),
      ]);
      if (signal.aborted) return;
    }
  };
}
