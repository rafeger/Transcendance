// Requêtes de l'API de progression (#45) : niveau, succès et règles.
// Clés de cache ['progress', pseudo] : invalidées à la fin d'une partie
// (game:rewards), donc le profil est à jour sans recharger la page.
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './api';
import type { ProgressionRules, UserProgress } from '../types/progression';

export function useProgress(userName: string | undefined) {
  return useQuery({
    queryKey: ['progress', userName],
    queryFn: () =>
      apiFetch<UserProgress>(`/users/${encodeURIComponent(userName!)}/progress`),
    enabled: Boolean(userName),
  });
}

export function useProgressionRules() {
  return useQuery({
    queryKey: ['progression-rules'],
    queryFn: () => apiFetch<ProgressionRules>('/progression/rules'),
    staleTime: Infinity, // les règles ne changent pas pendant une visite
  });
}
