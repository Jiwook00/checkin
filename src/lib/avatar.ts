import type { AvatarConfig } from "../types";

export const DEFAULT_AVATAR: AvatarConfig = {
  color: "yellow",
  shape: "blob1",
  eyes: "dots",
  nose: "none",
  mouth: "smile",
};

// 감정 얼굴을 아직 고르지 않은 글은 회색 얼굴로 보여 준다.
export function getArticleAvatar(avatar: AvatarConfig | null): AvatarConfig {
  return avatar ?? { ...DEFAULT_AVATAR, color: "gray" };
}
