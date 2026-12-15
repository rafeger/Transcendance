import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enLang from './locales/en/translation.json';
import frLang from './locales/fr/translation.json';
import koLang from './locales/ko/translation.json';

// the translations (the next section moves them into files)
const resources = {
  en: {
    translation: enLang
  },
  fr: {
    translation: frLang
  },
  ko: {
    translation: koLang
  }
};

i18n
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: 'en', // if you're using a language detector, do not define lng
    interpolation: {
      // React escapes what it renders; escape t() output yourself
      // before dangerouslySetInnerHTML
      escapeValue: false
    }
  });

export default i18n;