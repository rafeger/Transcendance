import { useTheme } from "../../contexts/ThemeContext";

type AnswerButtonProps = {
    answer: string;
    index: number;
    selectedAnswer: number | null;
    onSelect: (index: number) => void;
};

function AnswerButton({answer, index, selectedAnswer, onSelect,}: AnswerButtonProps) {
    const { theme } = useTheme();

    const isSelected = selectedAnswer === index;

    return (
        <button
            onClick={() => onSelect(index)}
            className={`w-full rounded-xl border p-4 text-left transition ${
                theme === "dark"
                    ? isSelected
                        ? "border-blue-400 bg-purple-600"
                        : "border-white/20 bg-blue-600 hover:bg-indigo-800"
                    : theme === "light"
                        ? isSelected
                            ? "border-blue-400 bg-purple-300"
                            : "border-white/20 bg-blue-300 hover:bg-indigo-300"
                        : isSelected
                            ? "border-blue-400 bg-[#654321]"
                            : "border-white/20 bg-[#D2D42A] hover:bg-yellow-300"
            }`}
    >
        {answer}
    </button>
    );
}

export default AnswerButton;