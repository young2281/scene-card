// components/Layout/Layout.tsx — 화면 틀 (위에 Nav, 아래에 페이지). 데이터를 모름
// 어떤 Nav를 넣을지는 app/AppLayout이 정해서 nav로 넘김
import type { ReactNode } from "react";
import { Outlet } from "react-router";
import styles from "./Layout.module.css";

export function Layout({ nav }: { nav: ReactNode }) {
  return (
    <div className={styles.shell}>
      {nav}
      <main className={styles.main}>
        <Outlet /> {/* 주소에 맞는 페이지가 여기 들어옴 */}
      </main>
    </div>
  );
}
