import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  LEGAL_UPDATED,
  PROJECT_URL,
  type LegalBlock,
  type LegalDoc,
} from '../../lib/legal';

const linkClass =
  'text-primary underline underline-offset-2 hover:decoration-2';

// Mise en forme dans les textes traduits : **gras** et [texte](adresse).
// Une adresse qui commence par « / » reste dans le site ; « project: »
// mène à la page du projet (PROJECT_URL).
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const bold = /^\*\*([^*]+)\*\*$/.exec(part);
        if (bold) {
          return (
            <strong key={i} className="font-semibold text-fg">
              {bold[1]}
            </strong>
          );
        }
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (link) {
          const [, label, target] = link;
          if (target.startsWith('/')) {
            return (
              <Link key={i} to={target} className={linkClass}>
                {label}
              </Link>
            );
          }
          const href = target === 'project:' ? PROJECT_URL : target;
          return (
            <a
              key={i}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              {label}
            </a>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'string') {
    return (
      <p>
        <Inline text={block} />
      </p>
    );
  }
  if ('list' in block) {
    return (
      <ul className="list-disc space-y-2 ps-6">
        {block.list.map((item, i) => (
          <li key={i}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    );
  }
  const { head, rows } = block.table;
  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table className="w-full text-start text-sm">
        <thead className="bg-raised text-fg">
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="px-4 py-3 text-start font-semibold">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-4 py-3 text-start font-medium text-fg">
                    <Inline text={cell} />
                  </th>
                ) : (
                  <td key={i} className="px-4 py-3">
                    <Inline text={cell} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Page légale complète, dans la langue choisie : titre, date de mise à jour,
// introduction et sections numérotées (texte : locales/<langue>/legal.json).
export function LegalPage({ doc }: { doc: 'privacy' | 'terms' }) {
  const { t, i18n } = useTranslation('legal');
  const content = t(doc, { returnObjects: true }) as LegalDoc;
  const date = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'long',
  }).format(new Date(`${LEGAL_UPDATED}T12:00:00`));

  return (
    <main className="min-h-screen bg-page px-4 py-16 text-fg">
      <article className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold">{content.title}</h1>
        <p className="mt-2 text-sm text-muted">
          {content.updated.replace('%DATE%', date)}
        </p>

        <div className="mt-6 space-y-3 leading-relaxed text-fg/80">
          {content.intro.map((paragraph, i) => (
            <p key={i}>
              <Inline text={paragraph} />
            </p>
          ))}
        </div>

        {content.sections.map((section) => (
          <section key={section.title} className="mt-10">
            <h2 className="mb-3 text-xl font-semibold text-fg">
              {section.title}
            </h2>
            <div className="space-y-3 leading-relaxed text-fg/80">
              {section.content.map((block, i) => (
                <Block key={i} block={block} />
              ))}
            </div>
          </section>
        ))}
      </article>
    </main>
  );
}
