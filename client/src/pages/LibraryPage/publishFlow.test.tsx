// pages/LibraryPage/publishFlow.test.tsx — 덱 공개 흐름 (12/9)
// 흐름: 공개하기 → (주제가 있든 없든) 같은 확인 모달 → 주제 선택 · 수정 → [공개하기]
// 확인: 항상 모달 · 저장된 주제만 미리 선택 · 칩은 선택만 · 주제 없이는 공개 못 함 · 안내문(메모 · 저장해 간 카드)
// 서버 · 훅 없이 돌림: 모달은 onPublish만 부르고, 실제 공개는 LibraryPage가 함
//   서버가 주제 없는 공개를 막는지는 server/tests/deck-publish.db.test.ts
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { CATEGORIES } from "../../lib/categories";
import { publicToggleAction } from "./publishFlow";
import { PublishDeckModal } from "./PublishDeckModal";

const [MOVIE, NEWS] = [CATEGORIES[1], CATEGORIES[3]]; // 영화·드라마, 뉴스·교양
afterEach(cleanup);

// 모달 띄우기 → 누가 불렸는지 볼 수 있게 가짜 함수 돌려줌
function openModal(initialTopic: string | null, busy = false) {
  const onPublish = vi.fn();
  const onClose = vi.fn();
  render(<PublishDeckModal initialTopic={initialTopic} busy={busy} onPublish={onPublish} onClose={onClose} />);
  const publishBtn = () => screen.getByRole("button", { name: busy ? /처리 중/ : "공개하기" });
  return { onPublish, onClose, publishBtn };
}
const chip = (label: string) => screen.getByRole("button", { name: label });

describe("공개하기를 누르면", () => {
  it("주제가 있든 없든 항상 확인 모달 (공개 중일 때만 바로 비공개)", () => {
    expect(publicToggleAction({ isPublic: false })).toBe("confirm");
    expect(publicToggleAction({ isPublic: true })).toBe("unpublish");
  });

  it("주제 유무와 상관없이 같은 모달 (제목 · 안내문이 같음)", () => {
    openModal(MOVIE.value);
    const withTopic = screen.getByRole("dialog").textContent?.replace(MOVIE.label, "");
    cleanup();
    openModal(null);
    const withoutTopic = screen.getByRole("dialog").textContent?.replace(MOVIE.label, "");
    expect(withTopic).toBe(withoutTopic);
  });

  it("안내: 메모는 공유 안 됨 + 저장해 간 카드는 지워도 남음", () => {
    openModal(null);
    expect(screen.getByText(/메모와 복습 기록은 나만 봐요/)).toBeInTheDocument();
    expect(screen.getByText(/덱을 지워도 그 사람에게 남아요/)).toBeInTheDocument();
  });
});

describe("주제가 이미 선택되어 있던 경우", () => {
  it("저장된 주제가 선택된 채로 열리고 바로 공개할 수 있음", () => {
    const { publishBtn } = openModal(MOVIE.value);
    expect(chip(MOVIE.label)).toHaveAttribute("aria-pressed", "true");
    expect(publishBtn()).toBeEnabled();
  });

  it("다른 주제로 수정할 수 있고, 바꾼 주제로 공개됨", async () => {
    const user = userEvent.setup();
    const { onPublish, publishBtn } = openModal(MOVIE.value);
    await user.click(chip(NEWS.label));
    expect(chip(MOVIE.label)).toHaveAttribute("aria-pressed", "false"); // 하나만 선택
    await user.click(publishBtn());
    expect(onPublish).toHaveBeenCalledTimes(1);
    expect(onPublish).toHaveBeenCalledWith(NEWS.value);
  });
});

describe("주제가 선택 안 되어 있던 경우", () => {
  it("아무 칩도 선택 안 된 채 열리고, 고르기 전엔 [공개하기]를 못 누름", async () => {
    const user = userEvent.setup();
    const { onPublish, publishBtn } = openModal(null);
    for (const c of CATEGORIES) expect(chip(c.label)).toHaveAttribute("aria-pressed", "false");
    expect(publishBtn()).toBeDisabled();
    await user.click(publishBtn()); // 눌러 봐도
    expect(onPublish).not.toHaveBeenCalled(); // 공개 안 됨
  });

  it("예전 덱처럼 주제가 빈 문자열이어도 안 고른 것으로", () => {
    const { publishBtn } = openModal("");
    expect(publishBtn()).toBeDisabled();
  });

  it("칩을 누르면 선택만 되고, [공개하기]를 눌러야 그 주제로 공개", async () => {
    const user = userEvent.setup();
    const { onPublish, publishBtn } = openModal(null);
    await user.click(chip(NEWS.label));
    expect(onPublish).not.toHaveBeenCalled(); // 칩만으로는 공개 안 됨
    await user.click(publishBtn());
    expect(onPublish).toHaveBeenCalledTimes(1);
    expect(onPublish).toHaveBeenCalledWith(NEWS.value);
  });
});

describe("공개하지 않고 나가기", () => {
  it("취소하면 공개 안 됨", async () => {
    const user = userEvent.setup();
    const { onPublish, onClose } = openModal(MOVIE.value);
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(onClose).toHaveBeenCalled();
    expect(onPublish).not.toHaveBeenCalled();
  });

  it("서버에 보내는 중이면 버튼이 막힘 (두 번 공개 방지)", () => {
    const { publishBtn } = openModal(MOVIE.value, true);
    expect(publishBtn()).toBeDisabled();
  });
});
