/// <reference types="node" />
// V27·V28 이달의 얼굴 (docs/acceptance.md, #210)
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AVATAR_LABELS, DEFAULT_AVATAR, randomAvatar } from "../lib/avatar";
import type { AvatarConfig } from "../types";
import EmotionBlob from "./EmotionBlob";
import EmotionPicker from "./EmotionPicker";

const css = readFileSync("src/index.css", "utf8");

// clipPath id는 렌더 위치에 따라 달라질 수 있어 지우고 비교한다
const draw = (avatar: AvatarConfig) =>
  renderToStaticMarkup(<EmotionBlob avatar={avatar} />).replace(
    /(id="|url\(#)[^")]+/g,
    "$1x",
  );

const values = (axis: keyof typeof AVATAR_LABELS) =>
  Object.keys(AVATAR_LABELS[axis]);

describe("얼굴 파츠", () => {
  it.each([
    "shape",
    "eyes",
    "nose",
    "mouth",
    "brows",
    "cheeks",
    "extra",
  ] as const)("V27 %s의 값마다 서로 다른 그림을 그린다", (axis) => {
    const drawn = values(axis).map((v) =>
      draw({ ...DEFAULT_AVATAR, [axis]: v }),
    );
    expect(new Set(drawn).size).toBe(drawn.length);
  });

  it("V27 새 파츠가 모두 있다", () => {
    expect(values("color")).toHaveLength(13);
    expect(values("shape")).toHaveLength(8);
    expect(values("brows")).toHaveLength(7);
    expect(values("cheeks")).toHaveLength(5);
    expect(values("extra")).toHaveLength(12);
  });

  it("V27 색마다 디자인 토큰이 있다", () => {
    for (const color of values("color")) {
      expect(css).toContain(`--color-emo-${color}:`);
    }
  });

  it("V28 새 축이 없는 저장된 얼굴은 모두 '없음'과 같게 그린다", () => {
    const saved: AvatarConfig = {
      color: "teal",
      shape: "blob2",
      eyes: "wink",
      nose: "dot",
      mouth: "grin",
    };
    expect(draw(saved)).toBe(
      draw({ ...saved, brows: "none", cheeks: "none", extra: "none" }),
    );
    // 눈·코·입·바탕 말고는 아무것도 그리지 않는다
    expect(draw(saved)).not.toContain("clipPath");
  });

  it("V27 아무렇게나 고른 얼굴은 고를 수 있는 값만 쓴다", () => {
    for (let i = 0; i < 200; i++) {
      const face: Record<string, string> = { ...randomAvatar() };
      for (const [axis, labels] of Object.entries(AVATAR_LABELS)) {
        expect(Object.keys(labels)).toContain(face[axis]);
      }
    }
  });

  it("V27 고르기 화면은 얼굴·꾸미기·색·모양 탭이고 처음은 얼굴 탭이다", () => {
    const html = renderToStaticMarkup(
      <EmotionPicker value={DEFAULT_AVATAR} onChange={() => {}} />,
    );
    for (const label of ["얼굴", "꾸미기", "색·모양", "아무렇게나"]) {
      expect(html).toContain(label);
    }
    for (const title of [">눈<", ">눈썹<", ">코<", ">입<"]) {
      expect(html).toContain(title);
    }
    expect(html).not.toContain(">소품<");
  });
});
