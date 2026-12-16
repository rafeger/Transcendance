import { LegalPage } from '../components/legal/LegalPage';

// Conditions d'utilisation : texte dans locales/<langue>/legal.json
function CGU() {
  return <LegalPage doc="terms" />;
}

export default CGU;
