import { useState } from "react";
import { PLAN_STEPS_SHOWN, visiblePlanSteps } from "../../lib/checkout-awards";
import type { YearReviewData, YearReviewPlan } from "../../lib/year-review";
import CheckoutAvatar from "./CheckoutAvatar";
import CheckoutSectionHeading from "./CheckoutSectionHeading";

// 07 1월의 나에게서 (#313): 1월에 적은 다짐 → 그 뒤 흐름(달 · 한 줄)
export default function CheckoutPlans({ review }: { review: YearReviewData }) {
  if (!review.plans.length) return null;
  return (
    <section
      aria-labelledby="checkout-plans"
      className="mt-6 flex flex-col gap-4 lg:mt-0 lg:gap-8"
    >
      <CheckoutSectionHeading
        id="checkout-plans"
        number="07"
        name="1월의 나에게서"
        title="계획은 이렇게 흘러갔어요"
      />
      <ul
        role="list"
        className="grid items-start gap-3 lg:grid-cols-3 lg:gap-4"
      >
        {review.plans.map((plan) => (
          <PlanCard key={plan.who} plan={plan} people={review.people} />
        ))}
      </ul>
    </section>
  );
}

function PlanCard({
  plan,
  people,
}: {
  plan: YearReviewPlan;
  people: string[];
}) {
  const [expanded, setExpanded] = useState(false);
  const { shown, hidden } = visiblePlanSteps(plan.steps, expanded);
  return (
    <li className="flex min-w-0 flex-col gap-3.5 rounded-paper-card border border-paper-line bg-paper-card p-4 lg:gap-4 lg:p-6">
      <div className="flex items-center gap-2.5">
        <CheckoutAvatar people={people} who={plan.who} size="card" />
        <h3 className="text-[17px] font-black">{plan.who}</h3>
      </div>
      <div className="flex flex-col gap-1.5 rounded-paper-menu bg-month-1 p-4 text-month-1-ink">
        <p className="text-xs font-bold">1월에 적은 것</p>
        <p className="text-[15px] leading-relaxed font-medium">
          {plan.jan.text}
        </p>
      </div>
      {plan.steps.length > 0 && (
        <ol
          role="list"
          className="ml-2.5 flex flex-col border-l-2 border-dashed border-paper-line pl-2"
        >
          {shown.map((step, i) => (
            <li key={i} className="flex flex-col gap-0.5 py-2 pl-3">
              <span className="text-xs font-bold text-paper-soft">
                {step.month}월
              </span>
              <span className="text-sm leading-relaxed">{step.text}</span>
            </li>
          ))}
        </ol>
      )}
      {(hidden > 0 || expanded) && plan.steps.length > PLAN_STEPS_SHOWN && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="h-11 rounded-paper-field border border-paper-line text-sm font-bold text-paper-soft outline-offset-2 focus-visible:outline-2 focus-visible:outline-paper-ink"
        >
          {expanded ? "접기" : `${hidden}개 더 보기`}
        </button>
      )}
    </li>
  );
}
