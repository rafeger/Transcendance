import { useEffect, useState } from "react";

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
            <div className="mb-2 flex justify-between">
                <span>Time remaining</span>
                <span className="font-bold">{timeLeft}s</span>
            </div>

            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-300">
                <div className="h-full rounded-full bg-blue-500 transition-all duration-1000"
                style={{ width: `${(timeLeft / timeLimit) * 100}%` }} />
            </div>
        </div>
    );
}

export default QuizTimer;