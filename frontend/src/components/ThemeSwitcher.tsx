import { useId, useTransition } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { THEME_LABELS, THEMES } from '../lib/themes';
import { useTranslation } from 'react-i18next';

// Choix du thème : des boutons radio (un seul choix, flèches du clavier pour
// passer de l'un à l'autre), dessinés comme un sélecteur à onglets.
function ThemeSwitcher() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const name = useId(); // un groupe par sélecteur, même s'il y en a deux à l'écran

  return (
    <fieldset className="inline-flex gap-1 rounded-control border border-border bg-surface p-1">
      <legend className="sr-only">{t('header.theme')}</legend>
      {THEMES.map((option) => (
        <label
          key={option}
          className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold text-fg transition-colors
          hover:bg-fg/10 has-checked:bg-primary has-checked:text-white has-checked:hover:bg-primary
          has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
        >
          <input
            type="radio"
            name={name}
            value={option}
            checked={theme === option}
            onChange={() => setTheme(option)}
            className="sr-only"
          />
          {THEME_LABELS[option]}
        </label>
      ))}
    </fieldset>
  );
}

export default ThemeSwitcher;
