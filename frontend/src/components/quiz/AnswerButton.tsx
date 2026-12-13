type AnswerButtonProps = {
    answer: string;
    index: number;
    selectedAnswer: number | null;
    onSelect: (index: number) => void;
};

function AnswerButton({answer, index, selectedAnswer, onSelect,}: AnswerButtonProps) {
    const isSelected = selectedAnswer === index;

    return (
        <button onClick={() => onSelect(index)}
        className={`w-full rounded-xl border p-4 text-start transition ${
            isSelected ? "border-blue-400 bg-blue-600 papyrus:border-primary papyrus:bg-primary papyrus:text-white"
            : "border-border bg-inset hover:bg-indigo-800 papyrus:hover:bg-raised"
        }`}>{answer}</button>
    );
}

export default AnswerButton;