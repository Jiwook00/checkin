// V144 둘러보기 체크아웃 (docs/acceptance.md, #371). 예시 멤버의 지어낸 체크아웃만 읽고 Supabase는 부르지 않는다
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_MEMBERS } from "../../demo/members";
import { supabase } from "../supabase";
import {
  fetchYearReview,
  fetchYearReviewPerson,
  fetchYearReviewRows,
} from "../year-review-query";

vi.mock("./mode", () => ({ IS_DEMO: true }));
vi.mock("../supabase", () => ({ supabase: { from: vi.fn() } }));

afterEach(() => expect(supabase.from).not.toHaveBeenCalled());

const signal = new AbortController().signal;
const ids = DEMO_MEMBERS.map(({ id }) => id);

describe("둘러보기 체크아웃", () => {
  it("V144 예시 멤버마다 2026년 글로 만든 체크아웃이 있다", async () => {
    const [first] = DEMO_MEMBERS;
    const person = await fetchYearReviewPerson(2026, first.id, signal);
    expect(person?.memberId).toBe(first.id);
    expect(person?.who).toBe(first.nickname);
    expect(person?.numbers.months.length).toBeGreaterThan(0);
    expect(person?.numbers.posts).toBeGreaterThanOrEqual(
      person?.numbers.months.length ?? 0,
    );
    expect(person?.lines.map((l) => l.month)).toEqual(person?.numbers.months);
    expect(person?.record?.length).toBe(1);
    expect(Math.max(...(person?.numbers.months ?? []))).toBeLessThanOrEqual(11);
  });

  it("V144 멤버 고르기는 예시 멤버뿐이다", async () => {
    const rows = await fetchYearReviewRows(2026, signal);
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) expect(ids).toContain(row.memberId);
  });

  it("V144 예시 멤버가 아닌 id와 모임 전체 결산은 없다", async () => {
    expect(
      await fetchYearReviewPerson(
        2026,
        "00000000-0000-4000-a000-000000000002",
        signal,
      ),
    ).toBeNull();
    expect(await fetchYearReview(2026, signal)).toBeNull();
  });
});
