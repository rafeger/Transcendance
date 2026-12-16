import { Link } from 'react-router-dom';
import { FaGithub, FaDiscord, FaInstagram } from 'react-icons/fa';
import { useTranslation } from 'react-i18next';
import { PROJECT_URL } from '../lib/legal';

function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-chrome-line bg-chrome">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between 
      gap-4 px-6 py-8 sm:flex-row md:px-12">
        <Link
          to="/"
          className="text-lg font-bold text-white transition hover:text-blue-400"
        >
          <span className="text-brand-1">Quiz</span>
          <span className="text-brand-2">Arena</span>
        </Link>

        <p className="text-center text-sm">
          © {new Date().getFullYear()} Quiz Arena. {t('footer.right')}
        </p>

        <div className="flex items-center gap-5">
          <a
            href={PROJECT_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Github"
            className="text-nav transition hover:-translate-y-1 hover:text-nav-active"
          >
            <FaGithub size={24} />
          </a>

          <a
            href="https://instagram.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram"
            className="text-nav transition hover:-translate-y-1 hover:text-nav-active"
          >
            <FaInstagram size={24} />
          </a>

          <a
            href="https://discord.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="Discord"
            className="text-nav transition hover:-translate-y-1 hover:text-nav-active"
          >
            <FaDiscord size={24} />
          </a>
        </div>

        <nav
          aria-label={t('footer.legal_links')}
          className="flex flex-wrap justify-center gap-5 text-sm"
        >
          <Link to="/privacy" className="transition hover:text-nav-active">
            {t('footer.privacy')}
          </Link>

          <Link to="/terms" className="transition hover:text-nav-active">
            {t('footer.terms')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;