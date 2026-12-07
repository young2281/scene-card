// components/HScroll/useScrollEdges.ts — 가로 스크롤 줄의 왼쪽 · 오른쪽이 잘려 있는지 (12/7)
// HScroll(덱 줄) 안에 있던 계산을 꺼냄 → 홈 주제 칩 줄(Segmented scroll)도 같이 씀
// ref: 실제로 가로 스크롤되는 요소 · deps: 내용이 바뀌면 다시 계산할 값 (칸 수 등)
import { useEffect, useState, type RefObject } from "react";

export function useScrollEdges(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  // left · right: 그쪽이 잘려 있는지
  // leftFlush · rightFlush (12/8): 그쪽 가장자리가 칸 끝과 맞는지 → 그림자를 칸 모서리처럼 둥글게 ( ), 아니면(칸 중간이 잘림) 일자 |
  const [cut, setCut] = useState({ left: false, right: false, leftFlush: false, rightFlush: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // scrollLeft: 왼쪽으로 넘긴 거리 · clientWidth: 보이는 폭 · scrollWidth: 내용 전체 폭 (1px 오차 허용)
    // const update = () =>
    //   setCut({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 }); ← 12/8 주석: flush 추가
    const near = (a: number, b: number) => Math.abs(a - b) <= 4; // 4px 이내면 "맞음"
    const update = () => {
      const box = el.getBoundingClientRect(); // 스크롤 줄의 보이는 영역
      const kids = Array.from(el.children).map((k) => k.getBoundingClientRect()); // 칸들 위치 (덱 칸 · 칩)
      // 가장자리에 걸친 칸: 왼쪽 끝 · 오른쪽 끝을 가로지르는 칸 (없으면 칸 사이 틈이 가장자리 → 맞은 것으로)
      const leftKid = kids.find((r) => r.left < box.left + 1 && r.right > box.left);
      const rightKid = kids.find((r) => r.left < box.right - 1 && r.right > box.right - 1);
      setCut({
        left: el.scrollLeft > 1,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
        leftFlush: !leftKid || near(leftKid.left, box.left), // 칸 시작이 왼쪽 끝에 맞음 → (
        rightFlush: !rightKid || near(rightKid.right, box.right), // 칸 끝이 오른쪽 끝에 맞음 → )
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update); // 창 크기가 바뀌면 잘림 여부도 바뀜
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return cut;
}
