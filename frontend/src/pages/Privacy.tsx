import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

// À compléter avant la mise en ligne
const SITE_NAME = 'QuizArena';
const CONTACT_EMAIL = 'contact@exemple.fr';
const LAST_UPDATED = 'JJ/MM/AAAA';
const COOKIE_DURATION = '7 jours';

const collectedData = [
  { data: 'email', origin: 'email_origin', isPublic: false },
  {
    data: 'password',
    origin: 'password_origin',
    isPublic: false,
  },
  { data: 'username', origin: 'username_origin', isPublic: true },
  {
    data: 'avatar',
    origin: 'avatar_origin',
    isPublic: true,
  },
  {
    data: 'history',
    origin: 'history_origin',
    isPublic: true,
  },
  {
    data: 'statistics',
    origin: 'statistics_origin',
    isPublic: true,
  },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-fg mb-3">{title}</h2>
      <div className="space-y-3 text-fg/80 leading-relaxed">{children}</div>
    </section>
  );
}

function Mail() {
  return (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className="text-sky-400 papyrus:text-primary hover:underline"
    >
      {CONTACT_EMAIL}
    </a>
  );
}

function Privacy() {
  const { t } = useTranslation();
  return (
    <main className="stay-dark min-h-screen bg-bg text-fg px-4 py-16">
      <article className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold">Politique de confidentialité</h1>
        <p className="mt-2 text-sm text-muted">
          Dernière mise à jour : {LAST_UPDATED}
        </p>

        <p className="mt-6 text-fg/80 leading-relaxed">
          {SITE_NAME} est un site de quiz développé dans le cadre d’un projet
          pédagogique à l’école 42 Paris. Cette page explique quelles données
          nous collectons, pourquoi, combien de temps nous les gardons et
          comment exercer vos droits, conformément au Règlement général sur la
          protection des données (RGPD).
        </p>

        <Section title={t('policy.title_1')}>
          <p>
            {t('policy.text_1_1')}{' '}
            {SITE_NAME}{t('policy.text_1_2')} <Mail />.
          </p>
        </Section>

        <Section title="2. Données collectées">
          <div className="overflow-x-auto rounded-lg border border-slate-800 papyrus:border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-200 papyrus:bg-raised papyrus:text-fg">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('policy.data')}</th>
                  <th className="px-4 py-3 font-semibold">{t('policy.origin')}</th>
                  <th className="px-4 py-3 font-semibold">
                    {t('policy.visible')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 papyrus:divide-border">
                {collectedData.map((row) => (
                  <tr key={row.data}>
                    <td className="px-4 py-3 text-fg">{row.data}</td>
                    <td className="px-4 py-3">{row.origin}</td>
                    <td className="px-4 py-3">
                      {row.isPublic ? t('policy.yes') : t('policy.no')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {t('policy.text_2')}
          </p>
        </Section>

        <Section title={t('policy.title_3')}>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong className="text-fg">
                Créer et gérer votre compte, vous authentifier
              </strong>{' '}
              {t('policy.text_3_2')}
            </li>
            <li>
              <strong className="text-fg">Faire fonctionner le jeu</strong>{' '}
              (parties, classements, profils publics) : exécution du service
              (art. 6.1.b RGPD).
            </li>
            <li>
              <strong className="text-fg">
                Assurer la sécurité du site
              </strong>{' '}
              {t('policy.text_3_6')}
            </li>
          </ul>
          <p>
            {t('policy.text_3_7')}
          </p>
        </Section>

        <Section title={t('policy.title_4')}>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong className="text-fg">
                Compte et données de profil
              </strong>{' '}
              {t('policy.text_4_2')}
            </li>
            <li>
              <strong className="text-fg">Parties et statistiques</strong> :
              supprimées en même temps que le compte. Les parties jouées contre
              d’autres joueurs sont conservées sous forme anonymisée (« joueur
              supprimé ») pour ne pas fausser leur historique.
            </li>
            <li>
              <strong className="text-fg">
                Après une demande de suppression
              </strong>{' '}
              {t('policy.text_4_6')}
            </li>
            <li>
              <strong className="text-fg">Cookie d’authentification</strong>{' '}
              : {COOKIE_DURATION}, ou jusqu’à la déconnexion.
            </li>
          </ul>
        </Section>

        <Section title={t('policy.title_5')}>
          <p>
            {t('policy.text_5_1')}
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              Il est marqué <strong className="text-fg">HttpOnly</strong> :
              il n’est pas lisible par le code JavaScript de la page, ce qui
              limite les risques de vol de session.
            </li>
            <li>
              {t('policy.text_5_5')}
            </li>
          </ul>
          <p>
            Nous n’utilisons{' '}
            <strong className="text-fg">aucun traceur</strong> : pas de
            cookie publicitaire, pas d’outil de mesure d’audience, pas de réseau
            social intégré. Ce cookie étant strictement nécessaire au service,
            il ne requiert pas votre consentement préalable (article 82 de la
            loi Informatique et Libertés) ; c’est pourquoi aucun bandeau cookies
            n’est affiché.
          </p>
        </Section>

        <Section title={t('policy.title_6')}>
          <p>
            {t('policy.text_6')}
          </p>
        </Section>

        <Section title={t('policy.title_7')}>
          <p>
            {t('policy.text_7_1')}
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong className="text-fg">Droit d’accès</strong> : obtenir
              une copie des données que nous détenons sur vous.
            </li>
            <li>
              <strong className="text-fg">Droit de rectification</strong> :
              corriger vos données. Le pseudo, l’email et l’avatar sont
              modifiables directement depuis la page de profil.
            </li>
            <li>
              <strong className="text-fg">Droit à l’effacement</strong> :
              supprimer votre compte et les données associées, depuis la page de
              profil ou sur simple demande.
            </li>
          </ul>
          <p>
            {t('policy.text_7_8')}<Mail />{' '}
            {t('policy.text_7_9')}
          </p>
          <p>
            {t('policy.text_7_10')}{' '}
            <a
              href="https://www.cnil.fr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 papyrus:text-primary hover:underline"
            >
              {t('policy.cnil')}
            </a>
            .
          </p>
        </Section>

        <Section title={t('policy.title_8')}>
          <p>
            Pour toute question sur cette politique ou sur vos données :{' '}
            <Mail />. Les règles d’utilisation du site sont décrites dans les{' '}
            <a href="/terms" className="text-sky-400 papyrus:text-primary hover:underline">
              Conditions générales d’utilisation
            </a>
            .
          </p>
        </Section>
      </article>
    </main>
  );
}

export default Privacy;
