// G21 리마인더 초안 카드의 얼굴 (docs/acceptance.md, #236)
import { describe, expect, it } from "vitest";
import type { AvatarConfig } from "../types";
import { latestFaceByMember } from "./reminder-faces";

const blue: AvatarConfig = {
  color: "blue",
  shape: "round",
  eyes: "dots",
  nose: "none",
  mouth: "smile",
};
const green: AvatarConfig = { ...blue, color: "green" };

const article = (
  member_id: string,
  created_at: string,
  avatar: AvatarConfig | null,
) => ({ member_id, created_at, avatar });

describe("G21 멤버 이름 옆 얼굴", () => {
  it("G21 멤버의 가장 최근 글 얼굴을 쓴다", () => {
    const faces = latestFaceByMember([
      article("a", "2026-11-01T00:00:00Z", blue),
      article("a", "2026-12-01T00:00:00Z", green),
      article("a", "2026-10-01T00:00:00Z", blue),
    ]);
    expect(faces.get("a")).toEqual(green);
  });

  it("G21 얼굴을 고르지 않은 최근 글은 회색 얼굴이고, 글이 없으면 항목이 없다", () => {
    const faces = latestFaceByMember([
      article("a", "2026-11-01T00:00:00Z", blue),
      article("a", "2026-12-01T00:00:00Z", null),
    ]);
    expect(faces.get("a")?.color).toBe("gray");
    expect(faces.has("b")).toBe(false);
  });
});
