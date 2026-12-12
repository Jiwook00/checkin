// 둘러보기 중 맨 위에 붙는 36px 먹색 띠 (시안 1b, #297).
// 나가기·로그인은 둘 다 전체 페이지 이동이라 로그인 화면이 깨끗하게 열린다.
// 띠 높이 36px는 Layout의 `--demo-bar`(index.css의 h-app·top-app)와 같다.
const linkClass =
  "whitespace-nowrap underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper-white";

export default function DemoBar() {
  return (
    <section
      aria-label="둘러보기 안내"
      className="sticky top-0 z-40 flex h-9 items-center gap-2 bg-paper-ink px-3 font-paper-ui text-[12.5px] text-paper-white md:gap-2.5 md:text-[13px]"
    >
      <meta name="robots" content="noindex" />
      <span
        aria-hidden="true"
        className="size-2 flex-none rounded-full bg-emo-yellow"
      />
      <p className="min-w-0 flex-1 truncate font-semibold">
        둘러보기 모드{" "}
        <span className="font-normal opacity-75">· 예시 데이터</span>
      </p>
      <a href="/" className={`${linkClass} opacity-75 no-underline`}>
        나가기
      </a>
      <a href="/" className={`${linkClass} font-semibold`}>
        로그인
      </a>
    </section>
  );
}
