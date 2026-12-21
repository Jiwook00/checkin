import { Link } from "react-router-dom";

// 기록 화면 왼쪽 칸, 공통 질문 아래의 "2026 체크아웃" 카드 (#371, V57).
// 글자와 화살표만 둔다. 얼굴·사진·닫기 버튼은 없다.
export default function CheckoutEntryCard() {
  return (
    <Link
      to="/checkout/2026"
      className="flex min-h-11 items-center gap-3 rounded-paper-card border border-paper-ink bg-paper-card px-4 py-3 text-paper-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-ink"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-paper-title text-[17px] leading-snug font-bold">
          2026 체크아웃
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-paper-soft">
          내 한 해부터 넘겨 보고, 여덟 명 모두의 것도
        </span>
      </span>
      <span aria-hidden="true" className="flex-none text-lg">
        →
      </span>
    </Link>
  );
}
