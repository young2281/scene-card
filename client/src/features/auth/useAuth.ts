// useAuth.ts — 화면에서 const { session, loading } = useAuth()
import { useContext } from "react";
import { AuthContext } from "./AuthProvider";

export const useAuth = () => useContext(AuthContext); // 부르면 AuthContext의 값을 돌려주는 함수
