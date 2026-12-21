// 열려 있는 프리뷰 목록. 프리뷰를 만들 때 { path, label, desc }를 더한다.
const PREVIEWS: { path: string; label: string; desc: string }[] = [
  {
    path: "/dev/checkout-story",
    label: "체크아웃 장 틀 (#327)",
    desc: "탭해서 넘기는 개인 체크아웃의 틀. 제목만 있는 빈 장으로 넘기기·건너뛰기·진행 막대를 본다.",
  },
  {
    path: "/dev/checkout-end",
    label: "체크아웃 마지막 네 장 (#332)",
    desc: "나의 기록 · 모임 · 한 장 요약 · 1월 시간. 가짜 데이터로, 많이 쓴 사람·적게 쓴 사람·남의 체크아웃을 바꿔 본다.",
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
