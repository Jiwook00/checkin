// V57 체크아웃 카드 자리 (docs/acceptance.md, #371)
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { Announcement } from "../../types";
import RecordContextPanel from "./RecordContextPanel";

const announcement: Announcement = {
  id: "a1",
  content: "다음 달은 오프라인이에요",
  is_active: true,
  created_by: "member-1",
  created_at: "2026-12-01T00:00:00Z",
  checkin_members: { nickname: "서연" },
};

function render({
  question,
  checkout,
}: {
  question?: string;
  checkout: boolean;
}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <RecordContextPanel
        month="2026-12"
        currentMonth="2026-12"
        today="2026-12-20"
        lastMonth="2027-01"
        meeting={{ month: "2026-12", date: "2026-12-12", source: "known" }}
        status="past-confirmed"
        countdown={null}
        deciding={false}
        poll={null}
        question={question}
        announcement={announcement}
        checkout={checkout}
        onMonthChange={() => {}}
        onCurrentMonth={() => {}}
        onYearOpen={() => {}}
        onMeetingHover={() => {}}
      />
    </MemoryRouter>,
  );
}

const card = /<a [^>]*href="\/checkout\/2026"[^>]*>/;

describe("V57 체크아웃 카드 자리", () => {
  it("V57 공통 질문 바로 아래, 공지보다 위에 /checkout/2026 카드가 있다", () => {
    const html = render({
      question: "올해 가장 많이 바뀐 것은?",
      checkout: true,
    });
    const question = html.indexOf('aria-label="이달의 공통 질문"');
    const link = html.search(card);
    const notice = html.indexOf("다음 달은 오프라인이에요");
    expect(question).toBeGreaterThan(-1);
    expect(link).toBeGreaterThan(question);
    expect(notice).toBeGreaterThan(link);
  });

  it("V57 질문이 없는 달은 달력 카드 바로 아래다", () => {
    const html = render({ checkout: true });
    expect(html).not.toContain("이달의 공통 질문");
    expect(html.search(card)).toBeGreaterThan(html.indexOf("12일"));
    expect(html.search(card)).toBeLessThan(
      html.indexOf("다음 달은 오프라인이에요"),
    );
  });

  it("V57 제목·한 줄·화살표만 있고 얼굴·사진·닫기 버튼은 없다", () => {
    const html = render({ question: "질문", checkout: true });
    const link = html.slice(html.search(card));
    const body = link.slice(0, link.indexOf("</a>"));
    expect(body).toContain("2026 체크아웃");
    expect(body).toContain("내 한 해부터 넘겨 보고, 여덟 명 모두의 것도");
    expect(body).toContain("→");
    expect(body).not.toContain("<img");
    expect(body).not.toContain("<svg");
    expect(html).not.toContain('aria-label="닫기"');
  });

  it("V61 카드를 켜지 않으면 체크아웃 링크가 없다", () => {
    const html = render({ question: "질문", checkout: false });
    expect(html).not.toMatch(card);
    expect(html).not.toContain("체크아웃");
  });
});
