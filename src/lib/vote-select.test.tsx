// F24 일정 날짜 선택·저장·폰 바텀시트 (docs/acceptance.md, #226)
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import VoteDayPicker from "../components/vote/VoteDayPicker";
import type { DateInfo } from "../types";
import { hourLabel, voteSelectionSummary } from "./vote-select";

const WED: DateInfo = {
  date: "2026-12-09",
  month: 12,
  day: 9,
  dayName: "수",
  isWeekend: false,
};
const SAT: DateInfo = {
  date: "2026-12-12",
  month: 12,
  day: 12,
  dayName: "토",
  isWeekend: true,
};
const JAN: DateInfo = {
  date: "2027-01-05",
  month: 1,
  day: 5,
  dayName: "화",
  isWeekend: false,
};

describe("고른 시간 요약", () => {
  it("F24 시간은 두 자리 시:00으로 적는다", () => {
    expect(hourLabel(9)).toBe("09:00");
    expect(hourLabel(16)).toBe("16:00");
  });

  it("F24 평일은 고정 시간, 주말은 고른 시간을 날짜 순서대로 적는다", () => {
    const lines = voteSelectionSummary({
      dates: [WED, SAT],
      selectedDates: new Set([SAT.date, WED.date]),
      weekendHours: { [SAT.date]: new Set([19, 16]) },
      pollType: "online",
      weekdayTime: "21:00",
    });
    expect(lines.items).toEqual(["9일 21:00", "12일 16:00·19:00"]);
    expect(lines.slots).toBe(3);
  });

  it("F24 후보가 두 달에 걸치면 월을 붙이고, 고르지 않은 날은 적지 않는다", () => {
    const lines = voteSelectionSummary({
      dates: [WED, JAN],
      selectedDates: new Set([JAN.date]),
      weekendHours: {},
      pollType: "online",
      weekdayTime: "21:00",
    });
    expect(lines.items).toEqual(["1월 5일 21:00"]);
    expect(lines.slots).toBe(1);
  });

  it("F24 시간을 고르지 않은 주말은 시간 미선택으로 센다", () => {
    const lines = voteSelectionSummary({
      dates: [SAT],
      selectedDates: new Set([SAT.date]),
      weekendHours: {},
      pollType: "online",
      weekdayTime: "21:00",
    });
    expect(lines.items).toEqual(["12일 시간 미선택"]);
    expect(lines.slots).toBe(0);
  });
});

function picker(props: Partial<Parameters<typeof VoteDayPicker>[0]> = {}) {
  return renderToStaticMarkup(
    <VoteDayPicker
      info={SAT}
      pollType="online"
      weekdayTime="21:00"
      hours={[14, 16, 19, 21]}
      selected={true}
      selectedHours={new Set([16, 19])}
      othersWeekday={undefined}
      othersHours={{ 16: 2 }}
      onToggleDate={() => {}}
      onToggleHour={() => {}}
      {...props}
    />,
  );
}

describe("고른 날 시간 칩", () => {
  it("F24 날짜 제목과 시간 칩이 보이고 고른 칩만 눌린 상태다", () => {
    const html = picker();
    expect(html).toContain("12월 12일 토요일");
    for (const time of ["14:00", "16:00", "19:00", "21:00"]) {
      expect(html).toContain(time);
    }
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
  });

  it("F24 칩은 달 색(--mc)과 그 글자색(--on)을 쓰고 하드코딩 색이 없다", () => {
    const html = picker();
    expect(html).toContain("bg-(--mc)");
    expect(html).toContain("text-(--on)");
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b|bg-primary|text-white/i);
  });

  it("F24 다른 멤버가 그 시간을 고른 수를 알려준다", () => {
    expect(picker()).toContain("16:00 2명");
  });

  it("F24 평일은 고정 시간 칩 하나이고 누르면 날짜를 고른다", () => {
    const html = picker({
      info: WED,
      selected: false,
      selectedHours: new Set(),
      othersWeekday: 1,
    });
    expect(html).toContain("21:00");
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(1);
    expect(html).toContain("다른 멤버 1명이 가능해요");
  });
});
