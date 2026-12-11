// Catégories de questions (GET /api/categories) : chargement et calculs
// partagés par le formulaire de création et la salle d'attente.
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./api";
import type { CategoryAvailability } from "../types/categories";
import type { Difficulty } from "../types/game";

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
};

/** Liste des catégories et nombre de questions par difficulté (GET /api/categories). */
export function useCategories() {
    // useQuery : chargée une fois, gardée en cache et partagée entre les
    // composants qui utilisent la même clé (formulaire de création, salle d'attente)
    return useQuery({
        queryKey: ["categories"],
        queryFn: () => apiFetch<CategoryAvailability[]>("/categories"),
        staleTime: Infinity,
    });
}

/** Nombre de questions qui correspondent aux réglages (null = Mix). */
export function countAvailable(
    categories: CategoryAvailability[],
    category: number | null,
    difficulty: Difficulty | null,
): number {
    return categories
        .filter((c) => category === null || c.opentdbId === category)
        .flatMap((c) => c.difficulties)
        .filter((d) => difficulty === null || d.difficulty === difficulty)
        .reduce((total, d) => total + d.questionCount, 0);
}
