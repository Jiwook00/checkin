// 이달의 공통 질문. 그달 색을 15% 섞은 말풍선이고, 질문이 없는 달에는 부르지 않는다.
export default function QuestionBubble({ question }: { question: string }) {
  return (
    <section
      aria-label="이달의 공통 질문"
      className="relative mx-0.5 rounded-[16px_16px_16px_4px] bg-[color-mix(in_srgb,var(--mc)_14%,var(--color-paper-card))] px-4 pt-3.5 pb-4"
    >
      <p className="mb-2 font-paper-title text-sm text-(--mc)">
        <span
          aria-hidden="true"
          className="mr-1 inline-block translate-y-2 font-[Georgia,serif] text-[30px] leading-[0] font-bold"
        >
          “
        </span>
        이달의 공통 질문
      </p>
      <p className="text-[15px] leading-relaxed">{question}</p>
      <span
        aria-hidden="true"
        className="absolute -bottom-2.5 left-0 h-3 w-3.5 bg-[color-mix(in_srgb,var(--mc)_14%,var(--color-paper-card))] [clip-path:polygon(0_0,100%_0,0_100%)]"
      />
    </section>
  );
}
