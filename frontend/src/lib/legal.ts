// Pages légales : politique de confidentialité (/privacy) et conditions
// d'utilisation (/terms). Le texte est dans locales/<langue>/legal.json ;
// ici, ce qui est commun à toutes les langues.

/** Dernière mise à jour des deux textes : à changer à chaque modification. */
export const LEGAL_UPDATED = '2026-12-16';

/** Page du projet, où joindre l'équipe (liens « project: » dans les textes). */
export const PROJECT_URL = 'https://github.com/rafeger/Transcendance';

/** Un bloc de texte : paragraphe, liste à puces ou tableau. */
export type LegalBlock =
  | string
  | { list: string[] }
  | { table: { head: string[]; rows: string[][] } };

export interface LegalSection {
  title: string;
  content: LegalBlock[];
}

/** Structure d'un document dans legal.json. */
export interface LegalDoc {
  title: string;
  /** « %DATE% » est remplacé par LEGAL_UPDATED, écrit dans la langue choisie. */
  updated: string;
  intro: string[];
  sections: LegalSection[];
}
