import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGame } from "../../contexts/useGame";
import { useAuth } from "../../contexts/useAuth";
import { useRoom } from "../../contexts/useRoom";
import { useToast } from "../ui";
import { useRemainingMs } from "../../hooks/useRemainingMs";
import { roomErrorMessage } from "../../lib/roomErrors";
import type { ChoiceId, PowerKind, RoomState } from "../../types/game";
import AnswerGrid from "./AnswerGrid";
import GameTimer from "./GameTimer";
import Podium from "./Podium";
import PowerBar from "./PowerBar";
import Scoreboard from "./Scoreboard";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../contexts/ThemeContext";

const DIFFICULTY_STYLE = {
    easy: "bg-green-600/30 text-green-200",
    medium: "bg-yellow-600/30 text-yellow-200",
    hard: "bg-red-600/30 text-red-200",
} as const;

// Écran de jeu (#23) : affiché par la page Room tant que le salon n'est pas
// dans le LOBBY. Tout vient du serveur via useGame() ; cet écran ne fait
// qu'afficher et envoyer les réponses.
function GameScreen({ room }: { room: RoomState }) {
    const { isDark } = useTheme();
    const { t } = useTranslation();
    const { game, submitAnswer, activatePower } = useGame();
    const { user } = useAuth();
    const { rematch, leaveRoom } = useRoom();
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [pending, setPending] = useState(false);
    const [powerPending, setPowerPending] = useState(false);

    const myId = user?.id;
    const isHost = room.hostId === myId;
    const host = room.players.find((p) => p.userId === room.hostId);
    const question = game.question;
    const canAnswer = game.phase === "QUESTION" && !game.myAnswer;
    const removed = game.myPower?.removed ?? [];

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
            if (choice && canAnswer && !removed.includes(choice.id)) {
                event.preventDefault();
                void answer(choice.id);
            }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    });

    async function handlePower(power: PowerKind) {
        setPowerPending(true);
        const result = await activatePower(power);
        setPowerPending(false);
        if (!result.ok && result.code !== "INVALID_STATE") {
            showToast({ variant: "error", message: roomErrorMessage(result.code) });
        }
    }

    // un autre joueur utilise son pouvoir : petite notification. Seulement
    // pour les nouveaux (pas ceux déjà là quand on revient après un F5).
    const announced = useRef(new Set<string>());
    useEffect(() => {
        const serverNow = Date.now() + game.offset;
        for (const used of game.powersUsed) {
            const key = `${used.userId}:${used.ts}`;
            if (announced.current.has(key)) continue;
            announced.current.add(key);
            if (used.userId === myId || serverNow - used.ts > 2_000) continue;
            const name = game.players[used.userId]?.displayName ?? t('game_screen.a_player');
            showToast({
                variant: "info",
                message: used.power === "freeze"
                    ? `❄️ ${name} ${t('game_screen.message_froze')} (+5 s).`
                    : `½ ${name} ${t('game_screen.message_used')} 50/50.`,
            });
        }
    }, [game.powersUsed, game.players, game.offset, myId, showToast]);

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
        <main className={`min-h-screen px-4 py-8 text-white sm:py-12 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
            <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_18rem]">
                <div className="min-w-0">
                    <header className="mb-6 flex flex-wrap items-center justify-between gap-2">
                        <h1 className="text-2xl font-bold">{room.name}</h1>
                        {question && game.phase !== "FINISHED" && (
                            <p className="text-slate-400">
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
                            <QuestionView game={game} canAnswer={canAnswer} onAnswer={answer}
                            powerPending={powerPending} onUsePower={handlePower} />
                        )
                    ) : (
                        <CountdownView countdownAt={game.countdownAt} offset={game.offset} />
                    )}
                </div>

                <aside>
                    <Scoreboard game={game} playerIds={room.players.map((p) => p.userId)} myId={myId} />
                    {game.phase !== "FINISHED" && (
                        <button onClick={handleLeave} disabled={pending}
                        className="mt-4 w-full rounded-lg border border-black/80 py-2 text-sm text-black hover:bg-red-600 disabled:opacity-40">
                            {t('game_screen.leave')}
                        </button>
                    )}
                </aside>
            </div>
        </main>
    );
}

function CountdownView({ countdownAt, offset }: { countdownAt: number | null; offset: number }) {
    const remaining = useRemainingMs(countdownAt, offset);
    const { t } = useTranslation();
    return (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl bg-indigo-900 p-8"
        aria-live="polite">
            <p className="text-slate-300">{t('game_screen.get_ready')}</p>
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
    powerPending: boolean;
    onUsePower: (power: PowerKind) => void;
};

function QuestionView({ game, canAnswer, onAnswer, powerPending, onUsePower }: QuestionViewProps) {
    const question = game.question!;
    const reveal = game.phase === "REVEAL" ? game.reveal : null;
    const myId = useAuth().user?.id;
    const myResult = reveal?.results.find((r) => r.userId === myId);
    const nextIn = useRemainingMs(reveal?.nextAt ?? null, game.offset);
    const isLast = question.index + 1 === question.total;

    // mon échéance (repoussée par mon gel) ; celle des joueurs qui ont gelé :
    // la révélation les attend, on dit pourquoi quand mon temps est écoulé
    const myDeadline = game.myPower?.deadline ?? question.deadline;
    const myTimeLeft = useRemainingMs(reveal ? null : myDeadline, game.offset);
    const othersFrozen = game.powersUsed.filter((u) => u.power === "freeze" && u.userId !== myId);
    const latestFrozen = othersFrozen.length ? Math.max(...othersFrozen.map((u) => u.deadline)) : null;
    const frozenWait = useRemainingMs(reveal ? null : latestFrozen, game.offset);
    const frozenNames = othersFrozen.map((u) => game.players[u.userId]?.displayName ?? "A player").join(", ");
    const { t } = useTranslation();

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
                    {isLast ? t('game_screen.final_result') : t('game_screen.next_question')} {Math.ceil(nextIn / 1000)}s
                </p>
            ) : (
                <div className="mb-4">
                    <GameTimer deadline={myDeadline} durationMs={question.durationMs} offset={game.offset}
                    frozenUntil={game.myPower?.frozenUntil ?? null} />
                    {myTimeLeft === 0 && frozenWait > 0 && (
                        <p className="mt-2 text-sm text-cyan-200">
                            ❄️ {frozenNames} {t('game_screen.froze')} {Math.ceil(frozenWait / 1000)}s
                        </p>
                    )}
                </div>
            )}

            <PowerBar line={myId === undefined ? undefined : game.powers[myId]} myPower={game.myPower}
            questionType={question.type} canUse={canAnswer && !game.myPower} isLastQuestion={isLast}
            justEarned={myResult?.powerGranted ?? false} pending={powerPending} onUse={onUsePower} />

            {/* texte brut : React l'échappe (jamais dangerouslySetInnerHTML) */}
            <h2 className="mb-6 text-xl font-semibold leading-snug sm:text-2xl">{question.text}</h2>

            <AnswerGrid choices={question.choices} myAnswer={game.myAnswer}
            correctChoiceId={reveal?.correctChoiceId ?? null} canAnswer={canAnswer} onAnswer={onAnswer}
            removed={game.myPower?.removed} />

            {/* annoncé par les lecteurs d'écran à chaque changement */}
            <p className="mt-4 min-h-6 text-center" aria-live="polite">
                {reveal
                    ? (myResult?.correct
                        ? `${t('game_screen.correct')} +${myResult.points} ${t('game_screen.pts')}`
                        : myResult?.choiceId
                          ? t('game_screen.wrong')
                          : t('game_screen.time_up')) + (myResult?.powerGranted ? t('game_screen.power') : "")
                    : game.myAnswer
                      ? t('game_screen.locked')
                      : t('game_screen.click')}
            </p>
        </section>
    );
}

export default GameScreen;
