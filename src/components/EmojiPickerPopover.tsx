import EmojiPicker, { EmojiStyle, Theme } from "emoji-picker-react";
import type { CssVars } from "./record/cssVars";

interface EmojiPickerPopoverProps {
  onSelect: (emoji: string) => void;
}

// 피커의 색 변수를 종이 토큰으로 덮는다
const paperPicker: CssVars = {
  "--epr-bg-color": "var(--color-paper-white)",
  "--epr-category-label-bg-color": "var(--color-paper-white)",
  "--epr-text-color": "var(--color-paper-ink)",
  "--epr-category-label-text-color": "var(--color-paper-soft)",
  "--epr-category-icon-active-color": "var(--color-paper-ink)",
  "--epr-highlight-color": "var(--color-paper-ink)",
  "--epr-picker-border-color": "var(--color-paper-line)",
  "--epr-search-border-color": "var(--color-paper-line)",
  "--epr-search-border-color-active": "var(--color-paper-ink)",
  "--epr-search-input-bg-color": "var(--color-paper-bg)",
  "--epr-search-input-bg-color-active": "var(--color-paper-bg)",
  "--epr-hover-bg-color": "var(--color-paper-context)",
  "--epr-focus-bg-color": "var(--color-paper-context)",
  "--epr-picker-border-radius": "var(--radius-paper-field)",
};

// emoji-picker-react 래퍼. ReactionBar에서 lazy import 되어
// 전체 이모지 피커 코드를 초기 번들에서 분리한다.
export default function EmojiPickerPopover({
  onSelect,
}: EmojiPickerPopoverProps) {
  return (
    <EmojiPicker
      onEmojiClick={(data) => onSelect(data.emoji)}
      emojiStyle={EmojiStyle.NATIVE}
      theme={Theme.LIGHT}
      previewConfig={{ showPreview: false }}
      searchPlaceHolder="이모지 검색"
      skinTonesDisabled
      lazyLoadEmojis
      style={paperPicker}
      width={300}
      height={360}
    />
  );
}
