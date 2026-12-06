// AuthProvider — "지금 로그인한 사람"을 앱 전체에 알려 줌
// 흐름: 앱 시작 → getSession()으로 저장된 로그인 확인 → onAuthStateChange로 로그인 · 로그아웃 · 갱신을 계속 들음
// 로그아웃하면 queryClient.clear(): 앞 사람 카드가 캐시에 남아 다음 사람에게 보이지 않게
import { createContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";

type AuthState = {
  session: Session | null;
  loading: boolean; // 처음 getSession 끝나기 전 = 아직 모름 (이때 /login으로 보내면 새로고침마다 튕김)
};
export const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });
  const qc = useQueryClient();

  useEffect(() => {
    // 처음 켜질 때: 저장된 세션 받아옴
    supabase.auth.getSession().then(({ data }) => setState({ session: data.session, loading: false }));
    // 로그인 · 로그아웃 때마다: 새 세션 받아서 갱신함
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ session, loading: false });
      if (event === "SIGNED_OUT") qc.clear(); // 로그아웃이면 캐시 비움
    });
    return () => sub.subscription.unsubscribe(); // 꺼질 때: 듣기 멈춤
  }, [qc]); // 처음 한 번만 실행됨

  return <AuthContext value={state}>{children}</AuthContext>; 
}
