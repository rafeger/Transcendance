import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enLang from './locales/en/translation.json';
import frLang from './locales/fr/translation.json';
import koLang from './locales/ko/translation.json';
import faLang from './locales/fa/translation.json';
// Pages légales (/privacy, /terms) : namespace à part, longs textes structurés
import enLegal from './locales/en/legal.json';
import frLegal from './locales/fr/legal.json';
import koLegal from './locales/ko/legal.json';
import faLegal from './locales/fa/legal.json';

const resources = {
  en: { translation: enLang, legal: enLegal },
  fr: { translation: frLang, legal: frLegal },
  ko: { translation: koLang, legal: koLegal },
  fa: { translation: faLang, legal: faLegal },
};

// Langues écrites de droite à gauche (ici le persan).
const RTL_LANGS = ['fa'];

// Langue mémorisée par l'utilisateur (sinon 'en'). localStorage peut être
// indisponible (navigation privée) → try/catch.
function savedLang(): string {
  try {
    return localStorage.getItem('lang') ?? 'en';
  } catch {
    return 'en';
  }
}

// Applique la direction du document : rtl pour le persan, ltr sinon.
// (Le navigateur fait alors l'essentiel du miroir ; les classes logiques
//  Tailwind — ps-/pe-, text-start/end… — s'inversent avec cette direction.)
function applyDir(lng: string): void {
  document.documentElement.dir = RTL_LANGS.includes(lng) ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
}

i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: savedLang(),
    fallbackLng: 'en',
    ns: ['translation', 'legal'],
    defaultNS: 'translation',
    interpolation: {
      // React escapes what it renders; escape t() output yourself
      // before dangerouslySetInnerHTML
      escapeValue: false,
    },
  });

applyDir(i18n.language); // au démarrage (restaure la langue + la direction)

i18n.on('languageChanged', (lng: string) => {
  try {
    localStorage.setItem('lang', lng); // mémorise le choix
  } catch {
    /* storage indisponible : on ignore */
  }
  applyDir(lng); // bascule la direction (RTL/LTR) à chaque changement
});

export default i18n;
