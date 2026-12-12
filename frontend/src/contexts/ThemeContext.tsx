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
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

// Nouvelle clé : l'ancienne (« theme ») a été remplie de « dark » pour tous les
// visiteurs, même sans choix de leur part (l'ancien code l'écrivait à chaque
// visite). On repart de zéro pour que le thème par défaut s'applique.
const STORAGE_KEY = 'quizarena-theme';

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
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);

  // Pose la classe du thème sur <html> (index.css en tire les couleurs).
  // useLayoutEffect, et non useEffect : il s'exécute avant que le navigateur
  // dessine la page, donc pas d'éclair de l'ancien thème au chargement.
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const name of THEMES) root.classList.toggle(name, name === theme);
  }, [theme]);

  // On n'enregistre que le choix du joueur : sans choix, il suit le thème
  // par défaut, même si celui-ci change un jour.
  function setTheme(next: Theme) {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // pas de stockage : le choix vaut pour cette visite seulement
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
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
