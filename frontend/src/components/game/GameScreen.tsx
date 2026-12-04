import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGame } from "../../contexts/useGame";
import { useAuth } from "../../contexts/useAuth";
import { useRoom } from "../../contexts/useRoom";
import { useToast } from "../ui";
import { useRemainingMs } from "../../hooks/useRemainingMs";
import { roomErrorMessage } from "../../lib/roomErrors";
import type { ChoiceId, RoomState } from "../../types/game";
import AnswerGrid from "./AnswerGrid";
import GameTimer from "./GameTimer";
import Podium from "./Podium";
import Scoreboard from "./Scoreboard";

const DIFFICULTY_STYLE = {
    easy: "bg-green-600/30 text-green-200",
    medium: "bg-yellow-600/30 text-yellow-200",
    hard: "bg-red-600/30 text-red-200",
} as const;

// Écran de jeu (#23) : affiché par la page Room tant que le salon n'est pas
// dans le LOBBY. Tout vient du serveur via useGame() ; cet écran ne fait
// qu'afficher et envoyer les réponses.
function GameScreen({ room }: { room: RoomState }) {
    const { game, submitAnswer } = useGame();
    const { user } = useAuth();
    const { rematch, leaveRoom } = useRoom();
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [pending, setPending] = useState(false);

    const myId = user?.id;
    const isHost = room.hostId === myId;
    const host = room.players.find((p) => p.userId === room.hostId);
    const question = game.question;
    const canAnswer = game.phase === "QUESTION" && !game.myAnswer;

    async function answer(choiceId: ChoiceId) {
        const result = await submitAnswer(choiceId);
        if (!result.ok && result.code !== "INVALID_STATE") {
            showToast({ variant: "error", message: roomErrorMessage(result.code) });
        }
    }

    // touches 1 à 4 : répondre au clavier
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
            const target = event.target as HTMLElement | null;
            if (target?.closest("input, textarea, select, [contenteditable]")) return;
            const index = Number(event.key) - 1;
            const choice = question?.choices[index];
            if (choice && canAnswer) {
                event.preventDefault();
                void answer(choice.id);
            }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    });

    async function handleRematch() {
        setPending(true);
        const result = await rematch();
        setPending(false);
        if (!result.ok) showToast({ variant: "error", message: roomErrorMessage(result.code) });
    }

    async function handleLeave() {
        setPending(true);
        const result = await leaveRoom();
        setPending(false);
        if (!result.ok) {
            showToast({ variant: "error", message: roomErrorMessage(result.code) });
            return;
        }
        navigate("/lobby");
    }

    return (
        <main className="min-h-screen bg-slate-950 px-4 py-8 text-white sm:py-12">
            <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_18rem]">
                <div className="min-w-0">
                    <header className="mb-6 flex flex-wrap items-center justify-between gap-2">
                        <h1 className="text-2xl font-bold">{room.name}</h1>
                        {question && game.phase !== "FINISHED" && (
                            <p className="text-slate-300">
                                Question {question.index + 1} / {question.total}
                            </p>
                        )}
                    </header>

                    {game.phase === "FINISHED" && game.over ? (
                        <Podium over={game.over} players={game.players} myId={myId}
                        isHost={isHost} hostName={host?.displayName} pending={pending}
                        onRematch={handleRematch} onLeave={handleLeave} />
                    ) : game.phase === "QUESTION" || game.phase === "REVEAL" ? (
                        question && (
                            <QuestionView game={game} canAnswer={canAnswer} onAnswer={answer} />
                        )
                    ) : (
                        <CountdownView countdownAt={game.countdownAt} offset={game.offset} />
                    )}
                </div>

                <aside>
                    <Scoreboard game={game} playerIds={room.players.map((p) => p.userId)} myId={myId} />
                    {game.phase !== "FINISHED" && (
                        <button onClick={handleLeave} disabled={pending}
                        className="mt-4 w-full rounded-lg border border-white/20 py-2 text-sm text-slate-300 hover:bg-red-600 disabled:opacity-40">
                            Leave the game
                        </button>
                    )}
                </aside>
            </div>
        </main>
    );
}

function CountdownView({ countdownAt, offset }: { countdownAt: number | null; offset: number }) {
    const remaining = useRemainingMs(countdownAt, offset);
    return (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl bg-indigo-900 p-8"
        aria-live="polite">
            <p className="text-slate-300">Get ready…</p>
            <p className="mt-4 text-7xl font-bold tabular-nums">
                {countdownAt === null ? "…" : Math.max(1, Math.ceil(remaining / 1000))}
            </p>
        </section>
    );
}

type QuestionViewProps = {
    game: ReturnType<typeof useGame>["game"];
    canAnswer: boolean;
    onAnswer: (choiceId: ChoiceId) => void;
};

function QuestionView({ game, canAnswer, onAnswer }: QuestionViewProps) {
    const question = game.question!;
    const reveal = game.phase === "REVEAL" ? game.reveal : null;
    const myId = useAuth().user?.id;
    const myResult = reveal?.results.find((r) => r.userId === myId);
    const nextIn = useRemainingMs(reveal?.nextAt ?? null, game.offset);
    const isLast = question.index + 1 === question.total;

    return (
        <section className="rounded-2xl bg-indigo-900 p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-white/10 px-3 py-1">{question.category}</span>
                <span className={`rounded-full px-3 py-1 ${DIFFICULTY_STYLE[question.difficulty]}`}>
                    {question.difficulty}
                </span>
            </div>

            {reveal ? (
                <p className="mb-4 text-slate-300">
                    {isLast ? "Final results" : "Next question"} in {Math.ceil(nextIn / 1000)}s
                </p>
            ) : (
                <div className="mb-4">
                    <GameTimer deadline={question.deadline} durationMs={question.durationMs} offset={game.offset} />
                </div>
            )}

            {/* texte brut : React l'échappe (jamais dangerouslySetInnerHTML) */}
            <h2 className="mb-6 text-xl font-semibold leading-snug sm:text-2xl">{question.text}</h2>

            <AnswerGrid choices={question.choices} myAnswer={game.myAnswer}
            correctChoiceId={reveal?.correctChoiceId ?? null} canAnswer={canAnswer} onAnswer={onAnswer} />

            {/* annoncé par les lecteurs d'écran à chaque changement */}
            <p className="mt-4 min-h-6 text-center" aria-live="polite">
                {reveal
                    ? myResult?.correct
                        ? `Correct! +${myResult.points} points`
                        : myResult?.choiceId
                          ? "Wrong answer."
                          : "Time is up, no answer."
                    : game.myAnswer
                      ? "Answer locked, waiting for the others…"
                      : "Press 1 to 4 or click an answer."}
            </p>
        </section>
    );
}

export default GameScreen;
