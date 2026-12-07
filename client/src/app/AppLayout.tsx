// app/AppLayout.tsx — Layout에 들어갈 Nav를 데이터와 함께 만들어 넘김
// components는 features를 import 못 해서, 여러 기능(auth · profile · decks)을 엮는 일은 app에서 함
// import type { ReactNode } from "react"; ← 12/7 주석 (search prop 안 넘김)
// import { ScrollRestoration, useLocation, useSearchParams } from "react-router"; ← 12/7 주석: 검색창을 홈 · 검색 결과 화면으로 옮겨서 검색어를 안 읽음
import { ScrollRestoration, useLocation } from "react-router";
import { Layout } from "../components/Layout";
import { Nav } from "../components/Nav";
import { useAuth } from "../features/auth/useAuth";
import { useMe } from "../features/profile/hooks/useMe";
import { useMyStats } from "../features/profile/hooks/useMyStats";
// import { SearchBox } from "../features/decks/components/SearchBox/SearchBox"; ← 12/7 주석: 검색은 홈 주제 칩 줄 · 검색 결과 화면으로 (B안)

export function AppLayout() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  // const [params] = useSearchParams(); ← 12/7 주석
  // 공유 덱 화면(/browse/:id)은 들어올 때 넘긴 backTo로 어느 메뉴에서 왔는지 앎 → 그 메뉴를 선택된 채로 둠
  const backTo = (useLocation().state as { backTo?: string } | null)?.backTo ?? "";
  const from = pathname.startsWith("/browse/") ? backTo : pathname; // 메뉴를 정하는 기준 주소
  const section = from === "/" ? "home" : from.startsWith("/library") || from.startsWith("/decks") ? "library" : undefined;
  // const onBrowse = from.startsWith("/browse"); // 검색 결과 · 둘러보기(또는 거기서 연 덱)면 검색창 강조
  // const query = pathname === "/browse" ? (params.get("q") ?? "") : ""; // 검색창에 채울 지금 검색어
  // const search = <SearchBox key={query} initial={query} active={onBrowse} />; // key: 검색어가 바뀌면 검색창을 새로 만듦

  return (
    <>
      {/* 12/6: 뒤로 가기면 그 화면 스크롤 위치 복원 (장면 둘러보기에서 덱 보고 돌아올 때), 새 화면이면 맨 위부터 */}
      <ScrollRestoration />
      {/* <Layout nav={session ? <LoggedInNav search={search} section={section} /> : <Nav loggedIn={false} search={search} section={section} />} /> ← 12/7 주석: Nav에서 검색창 뺌 (B안) */}
      <Layout nav={session ? <LoggedInNav section={section} /> : <Nav loggedIn={false} section={section} />} />
    </>
  );
}

// 로그인했을 때만 그려짐 → 로그아웃 상태에서 내 정보 · 통계를 요청하지 않음 (401 안 남)
// function LoggedInNav({ search, section }: { search: ReactNode; section?: "home" | "library" }) { ← 12/7 주석
function LoggedInNav({ section }: { section?: "home" | "library" }) {
  const { data: me } = useMe();
  const { data: stats } = useMyStats();
  return <Nav loggedIn stars={stats?.stars} name={me?.name} avatar={me?.avatar} section={section} />; // 12/7: search 안 넘김
}
