// 열려 있는 프리뷰 목록. 프리뷰를 만들 때 { path, label, desc }를 더한다.
const PREVIEWS: { path: string; label: string; desc: string }[] = [
  {
    path: "/dev/checkout-story",
    label: "체크아웃 표지·첫 문장·숫자 (#329)",
    desc: "가짜 데이터로 첫 세 장을 탭해서 넘겨 본다.",
  },
  {
    path: "/dev/checkout-story?profile=few",
    label: "체크아웃 · 적게 쓴 사람",
    desc: "글을 쓴 달만 얼굴이 있는 숫자 장을 본다.",
  },
  {
    path: "/dev/checkout-story?profile=no-photo",
    label: "체크아웃 · 표지 사진 없음",
    desc: "사진 없이 달과 글 조각을 배치한 표지를 본다.",
  },
  {
    path: "/dev/checkout-person",
    label: "체크아웃 자주 쓴 말·주제·한 줄들·이어진 이야기 (#330)",
    desc: "시드 데이터(지어낸 글)로 네 장을 본다. 많이 쓴 사람·적게 쓴 사람을 버튼으로 바꾼다.",
  },
  {
    path: "/dev/vote-time",
    label: "1월 16일 시간 고르기 (#367)",
    desc: "체크아웃 마지막 장(#332)에 들어갈 부품. 먼저 /에서 로그인해 두세요.",
  },
];

export default function DevIndex() {
  return (
    <div className="min-h-screen bg-paper-bg px-6 py-12 font-paper-ui text-paper-ink">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-1 font-paper-title text-2xl font-bold">
          Design Preview
        </h1>
        <p className="mb-10 text-sm text-paper-soft">
          확정 전의 화면 프리뷰를 여기에 둡니다.
        </p>

        {PREVIEWS.length === 0 ? (
          <p className="rounded-paper-card border border-paper-line bg-paper-card px-5 py-4 text-sm text-paper-soft">
            열려 있는 프리뷰가 없어요.
          </p>
        ) : (
          <div className="space-y-2">
            {PREVIEWS.map(({ path, label, desc }) => (
              <a
                key={path}
                href={path}
                className="block rounded-paper-card border border-paper-line bg-paper-card px-5 py-4"
              >
                <span className="font-paper-title font-semibold">{label}</span>
                <p className="mt-1 text-sm text-paper-soft">{desc}</p>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
