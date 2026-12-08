import { Link } from 'react-router-dom';
import { FaGithub, FaDiscord, FaInstagram } from 'react-icons/fa';
import { useTheme } from '../contexts/ThemeContext';
import { useTranslation } from 'react-i18next';

function Footer() {
  const { t } = useTranslation();
  const { isDark } = useTheme();

  return (
    <footer className={`border-t ${isDark ?
    "bg-linear-to-r from-purple-700 to-pink-600" :
    "bg-linear-to-r from-teal-300 to-sky-300"}`}>
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between 
      gap-4 px-6 py-8 sm:flex-row md:px-12">
        <Link
          to="/"
          className="text-lg font-bold text-white transition hover:text-blue-400"
        >
          <span className="text-pink-400">Quiz</span>
          <span className="text-blue-500">Arena</span>
        </Link>

        <p className="text-center text-sm">
          © {new Date().getFullYear()} Quiz Arena. {t('footer.right')}
        </p>

        <div className="flex items-center gap-5">
          <a
            href="https://github.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="Github"
            className="text-slate-400 transition hover:-translate-y-1 hover:text-white"
          >
            <FaGithub size={24} />
          </a>

          <a
            href="https://instagram.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="Github"
            className="text-slate-400 transition hover:-translate-y-1 hover:text-white"
          >
            <FaInstagram size={24} />
          </a>

          <a
            href="https://discord.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="Github"
            className="text-slate-400 transition hover:-translate-y-1 hover:text-white"
          >
            <FaDiscord size={24} />
          </a>
        </div>

        <nav
          aria-label="Liens légaux"
          className="flex flex-wrap justify-center gap-5 text-sm"
        >
          <Link to="/privacy" className="transition hover:text-white">
            {t('footer.privacy')}
          </Link>

          <Link to="/terms" className="transition hover:text-white">
            {t('footer.terms')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
