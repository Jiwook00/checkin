import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import EmptyState from "./paper/EmptyState";
import PageHeader from "./paper/PageHeader";
import PhotoLightbox from "./photos/PhotoLightbox";

interface Photo {
  name: string;
  url: string;
}

export default function PhotoAlbumPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    async function loadPhotos() {
      const { data, error } = await supabase.storage
        .from("checkin-images")
        .list("images/photo-album", {
          limit: 500,
          sortBy: { column: "created_at", order: "desc" },
        });

      if (error) {
        setLoadError(true);
      } else {
        const items = data
          .filter((f) => f.name !== ".emptyFolderPlaceholder")
          .map((f) => ({
            name: f.name,
            url: supabase.storage
              .from("checkin-images")
              .getPublicUrl(`images/photo-album/${f.name}`).data.publicUrl,
          }));
        setPhotos(items);
      }
      setLoading(false);
    }
    void loadPhotos();
  }, []);

  const selectedPhoto = selectedIndex === null ? null : photos[selectedIndex];

  return (
    <section className="px-4 pt-4 pb-8 md:px-7 md:pt-6">
      <PageHeader
        title="사진첩"
        description={photos.length > 0 ? `사진 ${photos.length}장` : undefined}
      />
      {loading ? (
        <EmptyState kind="loading" title="불러오는 중..." />
      ) : loadError ? (
        <EmptyState kind="error" title="사진을 불러오지 못했어요." />
      ) : photos.length === 0 ? (
        <EmptyState kind="empty" title="아직 사진이 없어요." />
      ) : (
        <ul
          role="list"
          aria-label="사진 목록"
          className="columns-2 gap-3 md:columns-4"
        >
          {photos.map((photo, index) => (
            <li key={photo.name} className="mb-3 break-inside-avoid">
              <button
                type="button"
                aria-label={`${index + 1}번째 사진 열기`}
                onClick={(event) => {
                  // 클릭할 때 버튼을 포커스하지 않는 브라우저도 닫힌 뒤 이곳으로 돌아온다.
                  event.currentTarget.focus({ preventScroll: true });
                  setSelectedIndex(index);
                }}
                className="block w-full overflow-hidden rounded-paper-day bg-paper-white p-1.5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
              >
                <img
                  src={photo.url}
                  alt=""
                  loading="lazy"
                  className="block h-auto w-full rounded-sm"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {selectedIndex !== null && selectedPhoto && (
        <PhotoLightbox
          src={selectedPhoto.url}
          index={selectedIndex}
          count={photos.length}
          onClose={() => setSelectedIndex(null)}
          onChange={setSelectedIndex}
        />
      )}
    </section>
  );
}
