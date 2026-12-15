import { useState } from "react";
import { questions } from "../data/questions";
import QuestionCard from "../components/quiz/QuestionCard";
import { useTranslation } from "react-i18next";


function Quiz() {
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
    const [score,setScore] = useState(0);
    const [isFinished, setFinished] = useState(false);
    const currentQuestion = questions[currentQuestionIndex];
    const { t } = useTranslation();
    function handleSelectAnswer(index: number) {
        if (selectedAnswer !== null) return ;
        setSelectedAnswer(index);
        if (index === currentQuestion.correctAnswer) {
            setScore((previousScore) => previousScore + 1);
        }
    }

    function handleNextQuestion() {
        if (selectedAnswer === null) return ;
        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex((previousIndex) => previousIndex + 1);
            setSelectedAnswer(null);
        } else {
            setFinished(true);
        }
    }

    function handleRestart() {
        setCurrentQuestionIndex(0);
        setSelectedAnswer(null);
        setScore(0);
        setFinished(false);
    }

    if (isFinished) {
        return (
            <main className="min-h-screen bg-page px-4 py-16">
                <div className="stay-dark mx-auto max-w-2xl rounded-2xl bg-panel
                p-8 text-center text-fg">
                    <h1 className="text-4xl font-bold">{t('game.quiz_finished')}</h1>
                    <p className="mt-6 text-2xl">{t('game.your_score', { score, total: questions.length })}</p>

                    <button onClick={handleRestart}
                    className="mt-8 rounded-lg bg-primary px-6 py-3 text-white hover:bg-primary-hover">
                        {t('podium.play_again')}
                    </button>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-page px-4 py-16">
            <div className="mx-auto max-w-3xl">
                <h1 className="text-center text-bold text-4xl">{t('game.title')}</h1>
                <p className="mt-4 text-center text-muted">
                    {t('game.question_progress', { current: currentQuestionIndex + 1, total: questions.length })}
                </p>
                <div className="mt-8">
                    <QuestionCard question={currentQuestion} selectedAnswer={selectedAnswer}
                    onSelectAnswer={handleSelectAnswer} />
                </div>

                <button onClick={handleNextQuestion} disabled={selectedAnswer === null}
                className="mt-6 w-full rounded-lg bg-blue-600 py-3 font-semibold text-white
                hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40
                papyrus:bg-primary papyrus:hover:bg-primary-hover">
                    {currentQuestionIndex === questions.length - 1 ? t('game.finish_quiz') : t('game.next_question')}
                </button>
            </div>
        </main>
    );
}

export default Quiz;
