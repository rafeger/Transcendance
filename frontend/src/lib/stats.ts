// Requêtes de l'API de statistiques (#28), avec React Query : chaque résultat
// est mis en cache et rechargé quand on revient sur la page, donc le profil et
// le classement sont à jour après une partie.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from './api';
import type {
  Leaderboard,
  LeaderboardSort,
  MatchHistory,
  UserStats,
} from '../types/stats';

const userPath = (userName: string) => `/users/${encodeURIComponent(userName)}`;

export function useUserStats(userName: string | undefined) {
  return useQuery({
    queryKey: ['stats', userName],
    queryFn: () => apiFetch<UserStats>(`${userPath(userName!)}/stats`),
    enabled: Boolean(userName),
  });
}

export function useMatchHistory(userName: string | undefined, page: number) {
  return useQuery({
    queryKey: ['matches', userName, page],
    queryFn: () =>
      apiFetch<MatchHistory>(`${userPath(userName!)}/matches?page=${page}`),
    enabled: Boolean(userName),
    // garde la page affichée pendant le chargement de la suivante
    placeholderData: keepPreviousData,
  });
}

export function useLeaderboard(page: number, sort: LeaderboardSort = 'score') {
  return useQuery({
    queryKey: ['leaderboard', sort, page],
    queryFn: () =>
      apiFetch<Leaderboard>(`/leaderboard?page=${page}&sort=${sort}`),
    placeholderData: keepPreviousData,
  });
}
