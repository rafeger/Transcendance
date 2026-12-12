import { Link } from 'react-router-dom';
import { AiFillThunderbolt } from 'react-icons/ai';
import { BiSolidTrophy } from 'react-icons/bi';
import { GiBrain } from 'react-icons/gi';
import { SiQuizlet } from 'react-icons/si';
import { Card, Button } from '../components/ui';

function Home() {
  return (
    <main className="min-h-screen bg-page px-4 py-16">
      <section className="flex flex-col items-end px-8">
        <SiQuizlet size={48} className="text-[blue] papyrus:text-brand-2" />
      </section>

      <section className="flex flex-col items-center px-6 py-24 text-center md:py-32">
        <span
          className="rounded-full border border-blue-400/30 bg-sky-400 px-4 py-2 text-sm
        font-semibold text-purple-500 dark:border-white/20 dark:bg-purple-700 dark:text-pink-500
        papyrus:border-border papyrus:bg-surface papyrus:text-brand-2"
        >
          The challenge begins here
        </span>

        <h1
          className="mt-8 mb-12 max-w-4xl text-4xl font-extrabold tracking-tight text-purple-500
        sm:text-6xl md:text-7xl dark:text-pink-500 papyrus:text-brand-2"
        >
          Test your knowledges.
        </h1>

        <Link to="/quiz">
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="transition duration-300 hover:-translate-y-1
          hover:scale-110 hover:bg-purple-500 papyrus:hover:bg-primary-hover"
          >
            Begin to play
          </Button>
        </Link>
      </section>

      <section
        className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4
      pb-4 sm:grid-cols-3 pt-4"
      >
        <Card
          as="article"
          padding="md"
          className="bg-indigo-300 dark:bg-indigo-800 papyrus:bg-surface"
        >
          <div className="text-xl">
            <GiBrain size={40} className="text-pink-400 papyrus:text-brand-1" />
            <h2 className="mt-4 text-4xl font-bold text-blue-500 papyrus:text-brand-1">
              Knowledges
            </h2>
            <p className="py-4">Discover some new subjects</p>
          </div>
        </Card>

        <Card
          as="article"
          padding="md"
          className="bg-fuchsia-200 dark:bg-fuchsia-700 papyrus:bg-surface"
        >
          <div className="text-xl">
            <BiSolidTrophy
              size={40}
              className="text-yellow-300 papyrus:text-brand-1"
            />
            <h2 className="mt-4 text-4xl font-bold text-blue-500 papyrus:text-brand-1">
              Scores
            </h2>
            <p className="py-4">Get some results and watch your progress!</p>
          </div>
        </Card>

        <Card
          as="article"
          padding="md"
          className="bg-teal-300 dark:bg-pink-500 papyrus:bg-surface"
        >
          <div className="text-xl">
            <AiFillThunderbolt
              size={40}
              className="text-yellow-300 papyrus:text-brand-1"
            />
            <h2 className="mt-4 text-4xl font-bold text-blue-500 papyrus:text-brand-1">
              Challenges
            </h2>
            <p className="py-4">Put your knowledge to the test</p>
          </div>
        </Card>
      </section>
    </main>
  );
}

export default Home;
