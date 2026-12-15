import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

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
        <h1 className="text-3xl font-bold">{t('policy.title')}</h1>
        <p className="mt-2 text-sm text-muted">
          {t('policy.last_update')} {LAST_UPDATED}
        </p>

        <p className="mt-6 text-fg/80 leading-relaxed">
          {SITE_NAME} {t('policy.title_text')}
        </p>

        <Section title={t('policy.title_1')}>
          <p>
            {t('policy.text_1_1')}{' '}
            {SITE_NAME}{t('policy.text_1_2')} <Mail />.
          </p>
        </Section>

        <Section title={t('policy.title_2')}>
          <div className="overflow-x-auto rounded-lg border border-slate-800 papyrus:border-border">
            <table className="w-full text-start text-sm">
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
          <ul className="list-disc ps-6 space-y-2">
            <li>
              <strong className="text-fg">
                {t('policy.text_3_1')}
              </strong>{' '}
              {t('policy.text_3_2')}
            </li>
            <li>
              <strong className="text-fg">{t('policy.text_3_3')}</strong>{' '}
              {t('policy.text_3_4')}
            </li>
            <li>
              <strong className="text-fg">
                {t('policy.text_3_5')}
              </strong>{' '}
              {t('policy.text_3_6')}
            </li>
          </ul>
          <p>
            {t('policy.text_3_7')}
          </p>
        </Section>

        <Section title={t('policy.title_4')}>
          <ul className="list-disc ps-6 space-y-2">
            <li>
              <strong className="text-fg">
                {t('policy.text_4_1')}
              </strong>{' '}
              {t('policy.text_4_2')}
            </li>
            <li>
              <strong className="text-fg">{t('policy.text_4_3')}</strong>
              {t('policy.text_4_4')}
            </li>
            <li>
              <strong className="text-fg">
                {t('policy.text_4_5')}
              </strong>{' '}
              {t('policy.text_4_6')}
            </li>
            <li>
              <strong className="text-fg">{t('policy.text_4_7')}</strong>{' '}
              : {COOKIE_DURATION}, {t('policy.text_4_8')}
            </li>
          </ul>
        </Section>

        <Section title={t('policy.title_5')}>
          <p>
            {t('policy.text_5_1')}
          </p>
          <ul className="list-disc ps-6 space-y-2">
            <li>
              {t('policy.text_5_2')} <strong className="text-fg">{t('policy.text_5_3')}</strong> :
              {t('policy.text_5_4')}
            </li>
            <li>
              {t('policy.text_5_5')}
            </li>
          </ul>
          <p>
            {t('policy.text_5_6')}{' '}
            <strong className="text-fg">{t('policy.text_5_7')}</strong> 
            {t('policy.text_5_8')}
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
          <ul className="list-disc ps-6 space-y-2">
            <li>
              <strong className="text-fg">{t('policy.text_7_2')}</strong> 
              {t('policy.text_7_3')}
            </li>
            <li>
              <strong className="text-fg">{t('policy.text_7_4')}</strong>
              {t('policy.text_7_5')}
            </li>
            <li>
              <strong className="text-fg">{t('policy.text_7_6')}</strong>
              {t('policy.text_7_7')}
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
            {t('policy.text_7_11')}{' '}
            <Mail />{t('policy.text_7_12')}{' '}
            <a href="/terms" className="text-sky-400 papyrus:text-primary hover:underline">
              {t('policy.cgu')}
            </a>
            .
          </p>
        </Section>
      </article>
    </main>
  );
}

export default Privacy;
