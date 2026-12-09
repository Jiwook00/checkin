interface AnnouncementCardProps {
  content: string;
  /** 쓴 사람 닉네임. 없으면 이름 줄을 그리지 않는다 */
  author?: string | null;
}

// 기록 맥락 칸의 공지 카드. 관리 화면의 미리보기도 같은 부품을 쓴다.
export default function AnnouncementCard({
  content,
  author,
}: AnnouncementCardProps) {
  return (
    <section
      aria-label="공지"
      className="rounded-paper-card border border-paper-line bg-paper-card px-4 py-3.5"
    >
      <h2 className="mb-1.5 font-paper-title text-[15px] font-bold">공지</h2>
      <p className="whitespace-pre-wrap wrap-anywhere text-[15px] leading-relaxed">
        {content}
      </p>
      {author && (
        <p className="mt-2 wrap-anywhere text-xs text-paper-soft">{author}</p>
      )}
    </section>
  );
}
