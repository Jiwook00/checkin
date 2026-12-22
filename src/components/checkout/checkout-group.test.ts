// V160 모임 장 얼굴 격자는 결산 글 수와 같은 글만 센다 (#411)
import { describe, expect, it } from "vitest";
import { EXCLUDED_POSTS } from "../../lib/year-review";
import { checkoutFixture } from "../../dev/checkout-story-fixtures";
import type { Retrospective } from "../../types";
import { checkoutGroup } from "./checkout-chapters";

const base = checkoutFixture("many");
const template = base.articles[0]!;
const article = (
  id: string,
  title: string,
  session: string,
): Retrospective => ({
  ...template,
  id,
  title,
  session,
});

describe("V160 모임 장 얼굴 격자", () => {
  const person = base.person;
  const excludedId = EXCLUDED_POSTS[0]!.id;
  const articles = [
    article("a", "7월 회고", "2026-07"),
    article("b", "<임시 공지글> 모임 안내", "2026-07"),
    article(excludedId, "고치기 전 글", "2026-07"),
    article("c", "8월 회고", "2026-08"),
  ];

  it("제목에 공지가 든 글은 달별 얼굴에 넣지 않는다", () => {
    const { months } = checkoutGroup(person, null, articles);
    expect(months[6]).toHaveLength(1);
  });

  it("결산이 제외한 중복 글은 달별 얼굴에 넣지 않는다", () => {
    const { months } = checkoutGroup(person, null, articles);
    expect(months[6]!.length + months[7]!.length).toBe(2);
  });

  it("공지·제외 글을 뺀 수가 글 수(posts)가 된다", () => {
    expect(checkoutGroup(person, null, articles).posts).toBe(2);
  });
});
