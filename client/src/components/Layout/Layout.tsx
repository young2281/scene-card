// components/Layout/Layout.tsx — 화면 틀 (위에 Nav, 아래에 페이지). 데이터를 모름
// 어떤 Nav를 넣을지는 app/AppLayout이 정해서 nav로 넘김
// 12/6: 머리 부분(Nav + 페이지별 아랫줄)을 위에 고정(sticky), 불투명 바탕 · 내렸을 때만 아래 선
//   페이지가 Nav 바로 아래에 줄을 붙이고 싶으면 <SubNav>로 감싸면 됨 (예: 홈 주제 필터)
//   → 머리 칸 안에 그려져서 Nav와 한 덩어리로 같이 고정됨 (Layout은 무엇이 들어오는지 모름)
//   Nav 높이는 CSS 변수 --nav-h로도 알려 줌 (다른 고정 요소가 그 아래에 맞출 때 씀)
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Outlet } from "react-router";
import styles from "./Layout.module.css";

// 머리 칸 안 "아랫줄" 자리(DOM 요소). SubNav가 여기로 그림
const SubNavSlot = createContext<HTMLElement | null>(null);

export function Layout({ nav }: { nav: ReactNode }) {
  const barRef = useRef<HTMLDivElement>(null); // 위에 붙는 머리 칸
  const [slot, setSlot] = useState<HTMLDivElement | null>(null); // 아랫줄 자리 (ref로 받아서 context로 내려 줌)
  const [scrolled, setScrolled] = useState(() => window.scrollY > 4); // 조금이라도 내렸으면 아래 경계선 표시

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    // 머리 칸 높이가 바뀔 때마다(창 크기 · 아랫줄 생김/사라짐) --nav-h 갱신
    const ro = new ResizeObserver(() => {
      document.documentElement.style.setProperty("--nav-h", `${Math.round(bar.getBoundingClientRect().height)}px`);
    });
    ro.observe(bar);
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener("scroll", onScroll, { passive: true }); // passive: 스크롤을 막지 않는다고 브라우저에 알림 → 부드러움
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.documentElement.style.setProperty("--nav-h", "0px"); // nav 없는 화면(복습 · 로그인)으로 가면 0 → 알림이 내려가 있지 않게
    };
  }, []);

  return (
    <div className={styles.shell}>
      <div ref={barRef} className={scrolled ? `${styles.navBar} ${styles.navScrolled}` : styles.navBar}>
        {nav}
        <div ref={setSlot} className={styles.subnav} /> {/* 페이지가 SubNav로 넣는 아랫줄 (없으면 안 보임) */}
      </div>
      <SubNavSlot.Provider value={slot}>
        <main className={styles.main}>
          <Outlet /> {/* 주소에 맞는 페이지가 여기 들어옴 */}
        </main>
      </SubNavSlot.Provider>
    </div>
  );
}

// 페이지에서 <SubNav>…</SubNav> → 그 내용이 Nav 바로 아래(머리 칸 안)에 그려짐
// 페이지를 떠나면 같이 사라짐 (createPortal: 컴포넌트는 페이지에 있고, 그려지는 위치만 머리 칸)
export function SubNav({ children }: { children: ReactNode }) {
  const slot = useContext(SubNavSlot);
  return slot ? createPortal(children, slot) : null;
}
