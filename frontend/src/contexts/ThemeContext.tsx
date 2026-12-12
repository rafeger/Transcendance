import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';
import { DEFAULT_THEME, isTheme, THEMES, type Theme } from '../lib/themes';

type ThemeContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /** Raccourci pour les pages pas encore passées aux jetons de couleur. */
  isDark: boolean;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const STORAGE_KEY = 'theme';

/** Thème choisi lors d'une visite précédente, sinon le thème par défaut. */
function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isTheme(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME; // stockage indisponible (navigation privée stricte…)
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readStoredTheme);

  // Pose la classe du thème sur <html> (index.css en tire les couleurs).
  // useLayoutEffect, et non useEffect : il s'exécute avant que le navigateur
  // dessine la page, donc pas d'éclair de l'ancien thème au chargement.
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const name of THEMES) root.classList.toggle(name, name === theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // pas de stockage : le choix vaut pour cette visite seulement
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, isDark: theme === 'dark' }}>
      {children}
    </ThemeContext.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used in ThemeProvider');
  }
  return context;
}
