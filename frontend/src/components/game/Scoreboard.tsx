import type { GameView } from "../../lib/gameReducer";
import { useTranslation } from "react-i18next";

const DEFAULT_AVATAR = "/api/avatars/default.svg";

type ScoreboardProps = {
    game: GameView;
    /** userIds des joueurs encore dans le salon, dans l'ordre d'arrivée. */
    playerIds: number[];
    myId: number | undefined;
};

// Classement en direct : score, qui a répondu à la question en cours,
// points gagnés à la révélation, déconnexions et forfaits.
function Scoreboard({ game, playerIds, myId }: ScoreboardProps) {
    const { t } = useTranslation();
    const ids = [...new Set([...playerIds, ...Object.keys(game.scores).map(Number)])];
    const rows = ids
        .map((userId) => ({
            userId,
            score: game.scores[userId] ?? 0,
            player: game.players[userId],
            gained: game.reveal?.results.find((r) => r.userId === userId)?.points ?? null,
            answered: game.phase === "QUESTION" && game.answered.includes(userId),
            disconnected: userId in game.disconnected,
            forfeit: game.forfeits.includes(userId),
            hasPower: game.powers[userId]?.available ?? false,
            powerUsed: game.powersUsed.find((u) => u.userId === userId)?.power ?? null,
        }))
        .sort((a, b) => Number(a.forfeit) - Number(b.forfeit) || b.score - a.score);

    return (
        <section aria-labelledby="scoreboard-title" className="rounded-2xl bg-indigo-900 p-4">
            <h2 id="scoreboard-title" className="mb-3 text-lg font-semibold">{t('scoreboard.scores')}</h2>
            <ol className="space-y-2">
                {rows.map((row, i) => {
                    const isPlayerOnline = !row.disconnected && !row.forfeit;
                    
                    return (
                        <li 
                            key={row.userId}
                            className={`flex items-center gap-2 rounded-xl p-2 ${
                                row.userId === myId ? "bg-indigo-700" : "bg-indigo-950"
                            } ${row.forfeit ? "opacity-50" : ""}`}
                        >
                        <span className="w-5 text-center text-sm text-slate-400">{i + 1}</span>
                        <img 
                            src={row.player?.avatarUrl ?? DEFAULT_AVATAR} 
                            alt=""
                            className="size-8 rounded-full object-cover" 
                            />
                        <div className="flex flex-1 items-center gap-2 overflow-hidden">
                            <span className="truncate">
                                {row.player?.displayName ?? `${t('scoreboard.player')} ${row.userId}`}
                                {row.userId === myId && t('scoreboard.you')}
                            </span>
                            <span
                                title={isPlayerOnline ? t('scoreboard.online') : t('scoreboard.disconnected')}
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                    isPlayerOnline ? "bg-green-500" : "bg-red-500"}`}
                            />
                        </div>
                        {/* icônes groupées et serrées : le nom garde de la place */}
                        <span className="flex shrink-0 items-center gap-1 text-sm">
                            {row.powerUsed && (
                                <span title={row.powerUsed === "freeze" ? "Froze the timer" : "Used a 50/50"}>
                                    {row.powerUsed === "freeze" ? "❄️" : "½"}
                                    <span className="sr-only">{row.powerUsed === "freeze" ? " froze the timer" : " used a 50/50"}</span>
                                </span>
                            )}
                            {row.hasPower && !row.forfeit && (
                                <span className="text-yellow-300" title="Has a power">
                                    ⚡<span className="sr-only"> has a power</span>
                                </span>
                            )}
                            {row.answered && (
                                <span className="text-green-300" title="Answered">
                                    ✓<span className="sr-only"> answered</span>
                                </span>
                            )}
                        </span>
                        {row.disconnected && !row.forfeit && (
                            <span className="text-xs text-yellow-300">disconnected</span>
                        )}
                        {row.forfeit && <span className="text-xs text-red-300">left</span>}
                        {game.phase === "REVEAL" && row.gained !== null && row.gained > 0 && (
                            <span className="text-sm text-green-300">+{row.gained}</span>
                        )}
                        <span className="w-12 text-right font-mono tabular-nums">{row.score}</span>
                    </li>
                );
            })}
                
            </ol>
        </section>
    );
}

export default Scoreboard;
