import { useTranslation } from "react-i18next";
import type { GameOverPayload } from "../../types/game";
import type { GamePlayer } from "../../lib/gameReducer";

const DEFAULT_AVATAR = "/api/avatars/default.svg";

type PodiumProps = {
    over: GameOverPayload;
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
function Podium({ over, players, myId, isHost, hostName, pending, onRematch, onLeave }: PodiumProps) {
    const { t } = useTranslation();
    const name = (userId: number) => players[userId]?.displayName ?? `Player ${userId}`;
    const top = over.ranking.filter((r) => r.rank <= 3 && !r.forfeit);
    // ordre visuel : 2e, 1er, 3e
    const podium = [...top].sort((a, b) => {
        const order = (rank: number) => (rank === 1 ? 1 : rank === 2 ? 0 : 2);
        return order(a.rank) - order(b.rank);
    });
    const me = over.ranking.find((r) => r.userId === myId);

    return (
        <section aria-labelledby="podium-title" className="rounded-2xl bg-indigo-900 p-6 text-center">
            <h2 id="podium-title" className="text-3xl font-bold">
                {over.winnerId === null ? t('game.draw') : t('game.winner', { name: name(over.winnerId) })}
            </h2>
            {me && (
                <p className="mt-2 text-slate-300">
                    {t('game.you_finished', { rank: me.rank, score: me.score, correct: me.correctCount })}
                </p>
            )}

            <ol className="mt-8 flex items-end justify-center gap-3" aria-label={t('game.podium')}>
                {podium.map((r) => (
                    <li key={r.userId} className="flex w-28 flex-col items-center gap-2">
                        <img src={players[r.userId]?.avatarUrl ?? DEFAULT_AVATAR} alt=""
                        className="size-14 rounded-full object-cover" />
                        <span className="w-full truncate font-semibold">{name(r.userId)}</span>
                        <span className="text-sm text-slate-300">{r.score} {t('ranking.pts')}</span>
                        <div className={`flex w-full items-start justify-center rounded-t-xl bg-indigo-600 pt-2 text-2xl font-bold ${STEP_HEIGHT[r.rank] ?? "h-12"}`}>
                            {r.rank}
                        </div>
                    </li>
                ))}
            </ol>

            <h3 className="mt-8 text-start text-lg font-semibold">{t('game.final_ranking')}</h3>
            <ol className="mt-3 space-y-2 text-start">
                {over.ranking.map((r) => (
                    <li key={r.userId}
                    className={`flex items-center gap-3 rounded-xl p-3 ${r.userId === myId ? "bg-indigo-700" : "bg-indigo-950"}`}>
                        <span className="w-6 font-bold">{r.rank}.</span>
                        <span className="flex-1 truncate">{name(r.userId)}{r.forfeit && ` (${t('game.left')})`}</span>
                        <span className="text-sm text-slate-400">{t('game.correct', { count: r.correctCount })}</span>
                        <span className="w-16 text-end font-mono tabular-nums">{r.score}</span>
                    </li>
                ))}
            </ol>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                {isHost ? (
                    <button onClick={onRematch} disabled={pending}
                    className="rounded-lg bg-green-600 px-6 py-3 font-semibold hover:bg-green-500 disabled:opacity-40">
                        {t('game.play_again')}
                    </button>
                ) : (
                    <p className="self-center text-slate-300">
                        {t('game.waiting_rematch', { host: hostName ?? t('game.the_host') })}
                    </p>
                )}
                <button onClick={onLeave} disabled={pending}
                className="rounded-lg border border-white/20 px-6 py-3 hover:bg-red-600 disabled:opacity-40">
                    {t('game.leave_room')}
                </button>
            </div>
        </section>
    );
}

export default Podium;
