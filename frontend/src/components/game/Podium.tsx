import type { GameOverPayload, PlayerRewards } from "../../types/game";
import type { GamePlayer } from "../../lib/gameReducer";
<<<<<<< HEAD
import { useTranslation } from "react-i18next";
=======
import RewardsSummary from "./RewardsSummary";
>>>>>>> origin/main

const DEFAULT_AVATAR = "/api/avatars/default.svg";

type PodiumProps = {
    over: GameOverPayload;
    /** Mon XP et mes succès, reçus juste après la fin (#45). */
    rewards?: PlayerRewards;
    players: Record<number, GamePlayer>;
    myId: number | undefined;
    isHost: boolean;
    hostName: string | undefined;
    pending: boolean;
    onRematch: () => void;
    onLeave: () => void;
};

const STEP_HEIGHT: Record<number, string> = { 1: "h-32", 2: "h-24", 3: "h-16" };

// Écran de fin : podium des 3 premiers, classement complet, et « Rejouer »
// (l'hôte relance dans le même salon, avec les mêmes joueurs).
function Podium({ over, rewards, players, myId, isHost, hostName, pending, onRematch, onLeave }: PodiumProps) {
    const name = (userId: number) => players[userId]?.displayName ?? `Player ${userId}`;
    const top = over.ranking.filter((r) => r.rank <= 3 && !r.forfeit);
    // ordre visuel : 2e, 1er, 3e
    const podium = [...top].sort((a, b) => {
        const order = (rank: number) => (rank === 1 ? 1 : rank === 2 ? 0 : 2);
        return order(a.rank) - order(b.rank);
    });
    const me = over.ranking.find((r) => r.userId === myId);
    const { t } = useTranslation();

    return (
        <section aria-labelledby="podium-title" className="rounded-2xl bg-panel p-6 text-center shadow-sm">
            <h2 id="podium-title" className="text-3xl font-bold">
                {over.winnerId === null ? t('podium.draw') : `${name(over.winnerId)} ${t('podium.wins')}`}
            </h2>
            {me && (
<<<<<<< HEAD
                <p className="mt-2 text-slate-300">
                    {t('podium.you_finished')} #{me.rank} {t('podium.with')} {me.score} {t('podium.pts')} ({me.correctCount} {t('podium.correct')}).
=======
                <p className="mt-2 text-fg/80">
                    You finished #{me.rank} with {me.score} points ({me.correctCount} correct).
>>>>>>> origin/main
                </p>
            )}

            {rewards && <RewardsSummary rewards={rewards} />}

            <ol className="mt-8 flex items-end justify-center gap-3" aria-label="Podium">
                {podium.map((r) => (
                    <li key={r.userId} className="flex w-28 flex-col items-center gap-2">
                        <img src={players[r.userId]?.avatarUrl ?? DEFAULT_AVATAR} alt=""
                        className="size-14 rounded-full object-cover" />
                        <span className="w-full truncate font-semibold">{name(r.userId)}</span>
                        <span className="text-sm text-fg/80">{r.score} pts</span>
                        <div className={`flex w-full items-start justify-center rounded-t-xl bg-indigo-600 pt-2 text-2xl font-bold papyrus:bg-raised ${STEP_HEIGHT[r.rank] ?? "h-12"}`}>
                            {r.rank}
                        </div>
                    </li>
                ))}
            </ol>

            <h3 className="mt-8 text-left text-lg font-semibold">{t('podium.final_ranking')}</h3>
            <ol className="mt-3 space-y-2 text-left">
                {over.ranking.map((r) => (
                    <li key={r.userId}
                    className={`flex items-center gap-3 rounded-xl p-3 ${r.userId === myId ? "bg-raised" : "bg-inset"}`}>
                        <span className="w-6 font-bold">{r.rank}.</span>
<<<<<<< HEAD
                        <span className="flex-1 truncate">{name(r.userId)}{r.forfeit && t('podium.left')}</span>
                        <span className="text-sm text-slate-400">{r.correctCount} {t('podium.correct')}</span>
=======
                        <span className="flex-1 truncate">{name(r.userId)}{r.forfeit && " (left)"}</span>
                        <span className="text-sm text-muted">{r.correctCount} correct</span>
>>>>>>> origin/main
                        <span className="w-16 text-right font-mono tabular-nums">{r.score}</span>
                    </li>
                ))}
            </ol>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                {isHost ? (
                    <button onClick={onRematch} disabled={pending}
<<<<<<< HEAD
                    className="rounded-lg bg-green-600 px-6 py-3 font-semibold hover:bg-green-500 disabled:opacity-40">
                        {t('podium.play_again')}
                    </button>
                ) : (
                    <p className="self-center text-slate-300">
                        {t('podium.waiting')} {hostName ?? "the host"} {t('podium.start_new')}
                    </p>
                )}
                <button onClick={onLeave} disabled={pending}
                className="rounded-lg border border-white/20 px-6 py-3 hover:bg-red-600 disabled:opacity-40">
                    {t('podium.leave')}
=======
                    className="rounded-lg bg-green-600 px-6 py-3 font-semibold text-white hover:bg-green-500 disabled:opacity-40
                    papyrus:bg-good papyrus:hover:bg-good/90">
                        Play again
                    </button>
                ) : (
                    <p className="self-center text-fg/80">
                        Waiting for {hostName ?? "the host"} to start a new game…
                    </p>
                )}
                <button onClick={onLeave} disabled={pending}
                className="rounded-lg border border-border px-6 py-3 hover:bg-red-600 hover:text-white disabled:opacity-40">
                    Leave room
>>>>>>> origin/main
                </button>
            </div>
        </section>
    );
}

export default Podium;
