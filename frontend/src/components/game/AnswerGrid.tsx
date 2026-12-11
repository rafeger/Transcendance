import type { Choice, ChoiceId } from "../../types/game";

type AnswerGridProps = {
    choices: Choice[];
    /** Ma réponse (verrouillée dès l'envoi). */
    myAnswer: ChoiceId | null;
    /** Bonne réponse, connue seulement à la révélation. */
    correctChoiceId: ChoiceId | null;
    /** false pendant la révélation ou après avoir répondu. */
    canAnswer: boolean;
    /** Choix retirés par mon 50/50 : grisés, plus cliquables. */
    removed?: ChoiceId[];
    onAnswer: (choiceId: ChoiceId) => void;
};

function choiceStyle(id: ChoiceId, { myAnswer, correctChoiceId }: Pick<AnswerGridProps, "myAnswer" | "correctChoiceId">,
    isRemoved: boolean) {
    if (isRemoved) return "border-white/5 opacity-30 line-through";
    if (correctChoiceId) {
        if (id === correctChoiceId) return "border-green-400 bg-green-600/30";
        if (id === myAnswer) return "border-red-400 bg-red-600/30";
        return "border-white/10 opacity-50";
    }
    if (id === myAnswer) return "border-blue-300 bg-blue-600/40";
    return "border-white/20 bg-indigo-950 enabled:hover:border-blue-300 enabled:hover:bg-indigo-900";
}

// Les 2 ou 4 réponses. Touches 1 à 4 au clavier (gérées par GameScreen).
// Le texte est affiché comme du texte brut : React échappe tout, jamais de HTML.
function AnswerGrid({ choices, myAnswer, correctChoiceId, canAnswer, onAnswer, removed = [] }: AnswerGridProps) {
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {choices.map((choice, i) => {
                const isMine = choice.id === myAnswer;
                const isCorrect = correctChoiceId !== null && choice.id === correctChoiceId;
                const isRemoved = removed.includes(choice.id);
                return (
                    <button key={choice.id} type="button" disabled={!canAnswer || isRemoved}
                    onClick={() => onAnswer(choice.id)}
                    aria-pressed={isMine}
                    aria-keyshortcuts={String(i + 1)}
                    className={`flex min-h-16 items-center gap-3 rounded-xl border-2 p-4 text-start text-lg
                        transition-colors motion-reduce:transition-none disabled:cursor-default
                        ${choiceStyle(choice.id, { myAnswer, correctChoiceId }, isRemoved)}`}>
                        <span aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono text-sm">
                            {i + 1}
                        </span>
                        <span className="flex-1">
                            {choice.text}
                            {isRemoved && <span className="sr-only"> (removed by your 50/50)</span>}
                        </span>
                        {isCorrect && <span className="text-green-300">✓<span className="sr-only"> correct answer</span></span>}
                        {isMine && !isCorrect && correctChoiceId && <span className="text-red-300">✗<span className="sr-only"> your answer</span></span>}
                        {isMine && !correctChoiceId && <span className="text-sm text-blue-200">locked</span>}
                    </button>
                );
            })}
        </div>
    );
}

export default AnswerGrid;
