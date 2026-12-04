import { Link } from 'react-router-dom';
import { AiFillThunderbolt } from 'react-icons/ai';
import { BiSolidTrophy } from 'react-icons/bi';
import { GiBrain } from 'react-icons/gi';
import { useTheme } from '../contexts/ThemeContext';
import { Card, Button } from '../components/ui';


function Home() {
  const { theme } = useTheme();

  return (
    <main className={`min-h-screen px-4 py-16 ${theme === 'dark' ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" : theme === 'light' ?
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200" :
    "bg-[#FAE6BC]"}`}>

      <section className="flex flex-col items-center px-6 py-24 text-center md:py-32">
        <span className={`rounded-full border border-blue-400/30 bg-blue-400/10 px-4 
        py-2 text-sm font-semibold ${theme === 'dark'
        ? "border-white/20 bg-purple-700 text-pink-500" : theme === 'light'
        ? "bg-sky-400 text-purple-500" : "text-[#654321]"}`}
        >
          The challenge begins here
        </span>

        <h1 className={`mt-8 mb-12 max-w-4xl text-4xl font-extrabold tracking-tight
        sm:text-6xl md:text-7xl ${theme === 'dark'
                                ? "text-pink-500" : theme === 'light' 
                                ? "text-purple-500" : "text-[#654321]"}`}>
          Test your knowledges.
        </h1>

        <Link to="/quiz">
          <Button type="button" variant="primary" size="lg"
          className={`transition duration-300 hover:-translate-y-1
          hover:scale-110 ${ theme === 'dark' ? "hover:bg-purple-500" :
            theme === 'light' ? "hover:bg-rose-200" : "hover:bg-yellow-950"
          }`}>Begin to play</Button>
        </Link>
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4
      pb-4 sm:grid-cols-3 pt-4">
        <Card as="article" padding="md" className={`${theme === 'dark'
                                ? "bg-indigo-800" : theme === 'light'
                                ? "bg-indigo-300" : "bg-yellow-50"}`}>
          <div className="text-xl">
            <GiBrain size={40} className="text-pink-400" />
            <h2 className={`mt-4 text-4xl font-bold ${theme === 'dark'
            ? "text-blue-500" : theme === 'light'
            ? "text-blue-400" : "text-[#98690B]"}`}>Knowledges</h2>
            <p className={`py-4 ${theme === 'dark'
                                ? "text-pink-200" : theme === 'light' 
                                ? "text-purple-500" : "text-[#654321]"}`}>
              Discover some new subjects
            </p>
          </div>
        </Card>

        <Card as="article" padding="md" className={`${theme === 'dark'
                                ? "bg-fuchsia-700" : theme === 'light'
                                ? "bg-fuchsia-200" : "bg-yellow-50"}`}>
          <div className="text-xl">
            <BiSolidTrophy size={40} className="text-yellow-300" />
            <h2 className={`mt-4 text-4xl font-bold ${theme === 'dark'
            ? "text-blue-500" : theme === 'light'
            ? "text-blue-400" : "text-[#98690B]"}`}>Scores</h2>
            <p className={`py-4 ${theme === 'dark'
                                ? "text-pink-200" : theme === 'light' 
                                ? "text-purple-500" : "text-[#654321]"}`}>
              Get some results and watch your progress!
            </p>
          </div>
        </Card>

        <Card as="article" padding="md" className={`${theme === 'dark'
                                ? "bg-pink-500" : theme === 'light'
                                ? "bg-teal-300" : "bg-yellow-50"}`}>
          <div className="text-xl">
            <AiFillThunderbolt size={40} className="text-yellow-300" />
            <h2 className={`mt-4 text-4xl font-bold ${theme === 'dark'
            ? "text-blue-500" : theme === 'light'
            ? "text-blue-400" : "text-[#98690B]"}`}>Challenges</h2>
            <p className={`py-4 ${theme === 'dark'
                                ? "text-pink-200" : theme === 'light' 
                                ? "text-purple-500" : "text-[#654321]"}`}>
              Put your knowledge to the test
            </p>
          </div>
        </Card>
      </section>
    </main>
  );
}

export default Home;
