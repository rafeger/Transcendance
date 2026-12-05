import type { Difficulty } from './game';

/** Une entrée de GET /api/categories (QuestionsController, backend). */
export type CategoryAvailability = {
  /** Valeur à envoyer dans room:settings (`category`). */
  opentdbId: number;
  categoryName: string;
  difficulties: { difficulty: Difficulty; questionCount: number }[];
};
