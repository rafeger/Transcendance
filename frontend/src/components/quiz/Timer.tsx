import { useEffect, useState } from "react";
import { BiSolidTimer } from "react-icons/bi";

type TimerProps = {
    timeLimit: number;
    onTimeUp: () => void;
};

function QuizTimer({ timeLimit, onTimeUp }: TimerProps) {
    const [timeLeft, setTimeLeft] = useState(timeLimit);

    useEffect(() => {
        if (timeLeft === 0) {
            onTimeUp();
            return ;
        }

        const timer = setTimeout(() => {
            setTimeLeft((previousTime) => previousTime - 1);
        }, 1000);
        return () => clearTimeout(timer);
    }, [timeLeft, onTimeUp]);

    return (
        <div className="mb-6">
            <section className="flex flex-col items-center">
                <BiSolidTimer size={100} />
            </section>
            <div className="mb-2 flex justify-between">
                <span className="font-bold pl-96 text-blue-500">{timeLeft}s</span>
            </div>
        </div>
    );
}

export default QuizTimer;