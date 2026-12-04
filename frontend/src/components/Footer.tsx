import { Link } from 'react-router-dom';
import { FaGithub, FaDiscord, FaInstagram } from 'react-icons/fa';
import { useTheme } from '../contexts/ThemeContext';

function Footer() {
  const { theme } = useTheme();

  return (
    <footer className={`border-t ${theme === 'dark' ?
    "bg-linear-to-r from-purple-700 to-pink-600" : theme === 'light' ?
    "bg-linear-to-r from-teal-300 to-sky-300" : 
    "bg-linear-to-r from-[#E9D7B5] to-[#D8BD91] border-[#C4A779]"}`}>
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between 
      gap-4 px-6 py-8 sm:flex-row md:px-12">
        <Link
          to="/"
          className="text-lg font-bold text-white transition hover:text-blue-400"
        >
          <span className={`${theme === 'dark' ? "text-pink-400" :
            theme === 'light' ? "text-green-400" : "text-[#AD8928]"
           }`}>Quiz</span>
          <span className={`${theme === 'dark' ? "text-blue-500" :
            theme === 'light' ? "text-sky-400" : "text-[#654321]"
           }`}>Arena</span>
        </Link>

        <p className="text-center text-sm">
          © {new Date().getFullYear()} Quiz Arena. Tous droits réservés.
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
            Politique de confidentialité
          </Link>

          <Link to="/terms" className="transition hover:text-white">
            CGU
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
