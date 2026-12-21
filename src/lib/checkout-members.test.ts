// V140·V141·V143 다른 멤버의 체크아웃 보기 (docs/acceptance.md, #371)
import { describe, expect, it } from "vitest";
import {
  checkoutMembers,
  checkoutPath,
  josa,
  otherTitle,
} from "./checkout-members";

describe("주소", () => {
  it("V140 내 것은 /checkout/2026, 다른 멤버는 /checkout/2026/:memberId", () => {
    expect(checkoutPath("me", "me")).toBe("/checkout/2026");
    expect(checkoutPath("kate", "me")).toBe("/checkout/2026/kate");
  });
});

describe("남의 체크아웃 장 이름", () => {
  it("V141 받침에 따라 와/과를 고른다", () => {
    expect(josa("케이트", "과", "와")).toBe("케이트와");
    expect(josa("원", "과", "와")).toBe("원과");
    expect(josa("Kate", "과", "와")).toBe("Kate와");
  });

  it("V141 나의·내·나와를 그 사람 이름으로 바꾼다", () => {
    expect(otherTitle("나의 서랍", "케이트")).toBe("케이트의 서랍");
    expect(otherTitle("나의 한 줄들", "원")).toBe("원의 한 줄들");
    expect(otherTitle("나의 기록", "매드")).toBe("매드의 기록");
    expect(otherTitle("나와 겹친 사람", "케이트")).toBe("케이트와 겹친 사람");
    expect(otherTitle("나와 겹친 사람", "원")).toBe("원과 겹친 사람");
    expect(otherTitle("공통 질문의 내 답", "케이트")).toBe(
      "공통 질문, 케이트의 답",
    );
  });

  it("V141 나를 가리키지 않는 장 이름은 그대로다", () => {
    for (const title of ["표지", "숫자", "같은 질문, 다른 사람의 답", "모임"])
      expect(otherTitle(title, "케이트")).toBe(title);
  });
});

describe("멤버 고르기 순서", () => {
  const person = (memberId: string, who: string) => ({
    memberId,
    who,
    records: [],
  });

  it("V143 나를 맨 앞, 나머지는 가나다 순이다", () => {
    const people = [
      person("k", "케이트"),
      person("d", "대니"),
      person("w", "원"),
      person("b", "벨라"),
    ];
    expect(checkoutMembers(people, "w").map((p) => p.who)).toEqual([
      "원",
      "대니",
      "벨라",
      "케이트",
    ]);
  });

  it("V143 내 행이 없으면 가나다 순만 따른다", () => {
    const people = [person("k", "케이트"), person("d", "대니")];
    expect(checkoutMembers(people, "x").map((p) => p.who)).toEqual([
      "대니",
      "케이트",
    ]);
  });
});
