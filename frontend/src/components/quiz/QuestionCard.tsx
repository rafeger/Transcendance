import { useTheme } from "../../contexts/ThemeContext";
import type { Question } from "../../data/questions";
import AnswerButton from "./AnswerButton";

type QuestionCardProps = {
    question: Question;
    selectedAnswer: number | null;
    onSelectAnswer: (index: number) => void;
    hiddenAnswers: number[];
};

function QuestionCard({ question, selectedAnswer, onSelectAnswer, hiddenAnswers }: QuestionCardProps) {
    const { theme } = useTheme();

    return (
        <section className={`rounded-2xl p-6 ${theme === 'dark' ? "bg-surface" :
            theme === 'light' ? "bg-pink-200" : "bg-yellow-50"}`}>
            <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">{question.category}</span>
                <span className="text-sm text-slate-500">{question.difficulty}</span>
            </div>

            <h2 className="mt-6 text-2xl font-bold text-slate-500">{question.question}</h2>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {question.answers.map((answer, index) => {
                    if (hiddenAnswers.includes(index)) return null;

                    return (
                        <AnswerButton key={index} answer={answer} index={index}
                        selectedAnswer={selectedAnswer} onSelect={onSelectAnswer} />
                    );
                })}
            </div>
        </section>
    );
}

export default QuestionCard;