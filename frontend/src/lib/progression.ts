// Requêtes de l'API de progression (#45) : niveau, succès et règles.
// Clés de cache ['progress', pseudo] : invalidées à la fin d'une partie
// (game:rewards), donc le profil est à jour sans recharger la page.
import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { apiFetch } from './api';
import type { ProgressionRules, UserProgress } from '../types/progression';

// Nom et description d'un succès dans la langue choisie, à partir de son code
// (achievement_card.<code>.name / .description dans les traductions). Les
// nombres de la description (ex. « 10 bonnes réponses d'affilée ») viennent
// du serveur dans descriptionParams. Utilisé partout où un succès s'affiche :
// carte, podium et notification de fin de partie.
export function achievementText(
  t: TFunction,
  achievement: { code: string; descriptionParams?: Record<string, number> },
): { name: string; description: string } {
  const key = `achievement_card.${achievement.code}`;
  return {
    name: t(`${key}.name`),
    description: t(`${key}.description`, achievement.descriptionParams ?? {}),
  };
}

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
