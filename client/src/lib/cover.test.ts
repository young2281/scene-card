// lib/cover.test.ts — 덱 표지 이미지 주소 고르는 순서 (12/16: CSS 배경 → <img>로 바꾸면서 따로 뺀 함수)
// 순서: 올린 표지 → 첫 카드 영상 썸네일 → 없으면 null (null이면 칸은 연파랑 배경만)
import { describe, expect, it } from "vitest";
import { coverBackground, coverImage } from "./cover";

describe("coverImage", () => {
  it("올린 표지가 있으면 그걸 씀", () => {
    expect(coverImage("https://cdn.example/cover.png", "vid1")).toBe("https://cdn.example/cover.png");
  });
  it("표지가 없으면 첫 카드 영상 썸네일", () => {
    expect(coverImage(null, "vid1")).toBe("https://i.ytimg.com/vi/vid1/mqdefault.jpg");
  });
  it("둘 다 없으면 null", () => {
    expect(coverImage(null, null)).toBeNull();
  });
  it("CSS 배경(coverBackground)도 같은 이미지를 씀 (다른 화면이 그대로 쓰는 함수)", () => {
    expect(coverBackground(null, "vid1")).toContain("https://i.ytimg.com/vi/vid1/mqdefault.jpg");
    expect(coverBackground(null, null)).toBe("var(--tint-blue)");
  });
});
