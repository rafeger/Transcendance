import type { GameView } from "../../lib/gameReducer";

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
        }))
        .sort((a, b) => Number(a.forfeit) - Number(b.forfeit) || b.score - a.score);

    return (
        <section aria-labelledby="scoreboard-title" className="rounded-2xl bg-indigo-900 p-4">
            <h2 id="scoreboard-title" className="mb-3 text-lg font-semibold">Scores</h2>
            <ol className="space-y-2">
                {rows.map((row, i) => {
                    const isPlayerOnline = !row.disconnected && !row.forfeit;
                    
                    return (
                        <li 
                            key={row.userId}
                            className={`flex items-center gap-3 rounded-xl p-2 ${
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
                                {row.player?.displayName ?? `Player ${row.userId}`}
                                {row.userId === myId && " (You)"}
                            </span>
                            <span
                                title={isPlayerOnline ? "Online" : "Disconnected"}
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                    isPlayerOnline ? "bg-green-500" : "bg-red-500"}`}
                            />
                        </div>
                        {row.answered && (
                            <span className="text-sm text-green-300" title="Answered">
                                ✓<span className="sr-only"> answered</span>
                            </span>
                        )}
                        {row.disconnected && !row.forfeit && (
                            <span className="text-xs text-yellow-300">disconnected</span>
                        )}
                        {row.forfeit && <span className="text-xs text-red-300">left</span>}
                        {game.phase === "REVEAL" && row.gained !== null && row.gained > 0 && (
                            <span className="text-sm text-green-300">+{row.gained}</span>
                        )}
                        <span className="w-14 text-right font-mono tabular-nums">{row.score}</span>
                    </li>
                );
            })}
                
            </ol>
        </section>
    );
}

export default Scoreboard;
