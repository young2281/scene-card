// PublicDeckTile.test.tsx — 첫 화면 표지 먼저 받기 (12/16)
// priority=true(홈 인기 덱 앞 3개): 바로 받기(eager) + 우선순위 높음(high)
// priority 없음(나머지): 화면에 보일 때 받기(lazy)
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PublicDeckTile } from "./PublicDeckTile";
import type { PublicDeckItem } from "../../types";

// 화면에 쓰는 칸만 채운 가짜 덱 (나머지 칸은 이 테스트와 상관없음)
const item = (coverVideoId: string | null) =>
  ({
    deck: { id: 1, title: "TED 과학", category: null, cardCount: 3, coverUrl: null },
    owner: null,
    saves: 0,
    weeklySaves: 0,
    sampleSentence: "",
    coverVideoId,
  }) as unknown as PublicDeckItem;

afterEach(cleanup); // 테스트마다 그린 화면 지우기

const coverImg = (container: HTMLElement) => container.querySelector("img[src*='i.ytimg.com']");

describe("PublicDeckTile 표지 받는 순서", () => {
  it("priority면 표지를 바로 · 먼저 받음", () => {
    const { container } = render(<PublicDeckTile item={item("vid1")} priority />, { wrapper: MemoryRouter });
    const img = coverImg(container);
    expect(img).toHaveAttribute("loading", "eager");
    expect(img).toHaveAttribute("fetchpriority", "high");
  });

  it("기본은 화면에 보일 때 받음", () => {
    const { container } = render(<PublicDeckTile item={item("vid1")} />, { wrapper: MemoryRouter });
    expect(coverImg(container)).toHaveAttribute("loading", "lazy");
  });

  it("표지 이미지가 없으면 <img>를 안 그림 (연파랑 칸만)", () => {
    const { container } = render(<PublicDeckTile item={item(null)} />, { wrapper: MemoryRouter });
    expect(coverImg(container)).toBeNull();
  });
});
