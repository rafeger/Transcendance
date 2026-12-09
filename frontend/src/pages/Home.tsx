import { Link } from 'react-router-dom';
import { AiFillThunderbolt } from 'react-icons/ai';
import { BiSolidTrophy } from 'react-icons/bi';
import { GiBrain } from 'react-icons/gi';
import { useTheme } from '../contexts/ThemeContext';
import { Card, Button } from '../components/ui';
import { useTranslation } from 'react-i18next';


function Home() {
  const { isDark } = useTheme();
  const { t } = useTranslation();

  return (
    <main className={`min-h-screen px-4 py-16 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
      <section className="flex flex-col items-center px-6 py-24 text-center md:py-32">
        <span className={`rounded-full border border-blue-400/30 bg-blue-400/10 px-4 
        py-2 text-sm font-semibold ${isDark
                                ? "border-white/20 bg-purple-700 text-pink-500"
                                : "bg-sky-400 text-purple-500"}`}
        >
          {t('home.challenge_begins')}
        </span>

        <h1 className={`mt-8 mb-12 max-w-4xl text-4xl font-extrabold tracking-tight
        sm:text-6xl md:text-7xl ${isDark
                                ? "text-pink-500"
                                : "text-purple-500"}`}>
          {t('home.test_knowledges')}
        </h1>

        <Link to="/quiz">
          <Button type="button" variant="primary" size="lg"
          className="transition duration-300 hover:-translate-y-1
          hover:scale-110 hover:bg-purple-500">{t('home.begin')}</Button>
        </Link>
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4
      pb-4 sm:grid-cols-3 pt-4">
        <Card as="article" padding="md" className={`${isDark
                                ? "bg-indigo-800"
                                : "bg-indigo-300"}`}>
          <div className="text-xl">
            <GiBrain size={40} className="text-pink-400" />
            <h2 className="mt-4 text-4xl font-bold text-blue-500">{t('home.title_knowledges')}</h2>
            <p className="py-4">{t('home.text_knowledges')}</p>
          </div>
        </Card>

        <Card as="article" padding="md" className={`${isDark
                                ? "bg-fuchsia-700"
                                : "bg-fuchsia-200"}`}>
          <div className="text-xl">
            <BiSolidTrophy size={40} className="text-yellow-300" />
            <h2 className={`mt-4 text-4xl font-bold text-blue-500`}>{t('home.title_scores')}</h2>
            <p className="py-4">{t('home.text_scores')}</p>
          </div>
        </Card>

        <Card as="article" padding="md" className={`${isDark
                                ? "bg-pink-500"
                                : "bg-teal-300"}`}>
          <div className="text-xl">
            <AiFillThunderbolt size={40} className="text-yellow-300" />
            <h2 className="mt-4 text-4xl font-bold text-blue-500">{t('home.title_challenges')}</h2>
            <p className="py-4">{t('home.text_challenges')}</p>
          </div>
        </Card>
      </section>
    </main>
  );
}

export default Home;
