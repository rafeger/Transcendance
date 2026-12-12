// Les thèmes de l'interface. Chaque nom est aussi une classe posée sur <html>
// (ThemeContext) ; ses couleurs sont dans index.css. Guide : docs/THEMES.md
export const THEMES = ['dark', 'light', 'papyrus'] as const;

export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = {
  dark: 'Dark',
  light: 'Light',
  papyrus: 'Papyrus',
};

/** Thème de qui n'a jamais choisi. */
export const DEFAULT_THEME: Theme = 'papyrus';

export function isTheme(value: unknown): value is Theme {
  return THEMES.includes(value as Theme);
}
