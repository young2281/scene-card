// features/decks/hooks/useDecks.ts — 받아오기 (useQuery)
import { useQuery } from "@tanstack/react-query";
import { fetchMyDecks, fetchPublicDeck, fetchPublicDecks } from "../api";
import { deckKeys } from "../queryKeys";
import type { PublicDeckQuery } from "../types";

export const useDecks = (enabled = true) => useQuery({ queryKey: deckKeys.all, queryFn: fetchMyDecks, enabled }); // enabled: 로그아웃이면 false (공유 덱 화면에서 401 안 나게)
export const usePublicDecks = (q: PublicDeckQuery = {}, enabled = true) =>
  useQuery({ queryKey: deckKeys.public(q), queryFn: () => fetchPublicDecks(q), enabled }); // enabled가 false면 요청 안 보냄 (검색창이 비었을 때)
export const usePublicDeck = (id: string) =>
  useQuery({ queryKey: deckKeys.publicOne(id), queryFn: () => fetchPublicDeck(id) });
