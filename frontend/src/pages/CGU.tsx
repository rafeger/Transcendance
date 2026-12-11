import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../contexts/ThemeContext';

// À compléter avant la mise en ligne
const SITE_NAME = 'QuizArena';
const CONTACT_EMAIL = 'contact@exemple.fr';
const LAST_UPDATED = 'JJ/MM/AAAA';
// Passer à true si l'équipe traduit ou modifie les questions OpenTDB
const QUESTIONS_MODIFIED = false;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold mb-3">{title}</h2>
      <div className="space-y-3 leading-relaxed">{children}</div>
    </section>
  );
}

function Mail() {
  return (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className="text-sky-400 hover:underline"
    >
      {CONTACT_EMAIL}
    </a>
  );
}

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sky-400 hover:underline"
    >
      {children}
    </a>
  );
}

function CGU() {
  const { isDark } = useTheme();
  const { t } = useTranslation();
  return (
    <main className={`min-h-screen px-4 py-16 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
      <article className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold">
          {t('cgu.title')}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {t('cgu.last_update')} {LAST_UPDATED}
        </p>

        <Section title={t('cgu.title_1')}>
          <p>
            {t('cgu.text_1_1')} {SITE_NAME}{t('cgu.text_1_2')}
          </p>
        </Section>

        <Section title={t('cgu.title_2')}>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              {t('cgu.text_2_1')}
            </li>
            <li>
              {t('cgu.text_2_2')}
            </li>
            <li>{t('cgu.text_2_3')}</li>
            <li>
              {t('cgu.text_2_4')}
            </li>
            <li>
              {t('cgu.text_2_5')}
            </li>
          </ul>
        </Section>

        <Section title={t('cgu.title_3')}>
          <p>{t('cgu.text_3_1')}</p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              {t('cgu.text_3_2')}
            </li>
            <li>{t('cgu.text_3_3')}</li>
            <li>
              {t('cgu.text_3_4')}
            </li>
            <li>
              {t('cgu.text_3_5')}
            </li>
            <li>
              {t('cgu.text_3_6')}
            </li>
          </ul>
          <p>
            {t('cgu.text_3_7')}<Mail /> {t('cgu.text_3_8')}
          </p>
        </Section>

        <Section title={t('cgu.title_4')}>
          <p>
            {t('cgu.text_4_1')}
          </p>
          <ol className="list-decimal pl-6 space-y-2">
            <li>{t('cgu.text_4_2')}</li>
            <li>{t('cgu.text_4_3')}</li>
            <li>
              {t('cgu.text_4_4')}
            </li>
            <li>{t('cgu.text_4_5')}</li>
            <li>{t('cgu.text_4_6')}</li>
          </ol>
          <p>
            {t('cgu.text_4_7')}<Mail />.
          </p>
        </Section>

        <Section title={t('cgu.title_5')}>
          <p>
            {t('cgu.text_5_1')}
          </p>
          <p>
            {t('cgu.text_5_2')}
          </p>
        </Section>

        <Section title={t('cgu.title_6')}>
          <p>
            {t('cgu.text_6_1')}
            <ExternalLink href="https://opentdb.com">
              {t('cgu.text_6_2')}
            </ExternalLink>{' '}
            {t('cgu.text_6_3')}{' '}
            <ExternalLink href="https://creativecommons.org/licenses/by-sa/4.0/">
              {t('cgu.text_6_4')}
            </ExternalLink>
            .
          </p>
          {QUESTIONS_MODIFIED && (
            <p>
              {t('cgu.text_6_5')}
            </p>
          )}
        </Section>

        <Section title={t('cgu.title_7')}>
          <p>
            {t('cgu.text_7')}
          </p>
        </Section>

        <Section title={t('cgu.title_8')}>
          <p>
            {t('cgu.text_8')}
          </p>
        </Section>

        <Section title={t('cgu.title_9')}>
          <p>
            {t('cgu.text_9_1')} <Mail />{t('cgu.text_9_2')}{' '}
            <a href="/privacy" className="text-sky-400 hover:underline">
              {t('cgu.text_9_3')}
            </a>
            .
          </p>
        </Section>
      </article>
    </main>
  );
}

export default CGU;
