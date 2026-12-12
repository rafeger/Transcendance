import { useRemainingMs } from "../../hooks/useRemainingMs";
import { standings } from "../../lib/tournament";
import type { GamePlayer } from "../../lib/gameReducer";
import {
    TOURNAMENT_PAUSE_MS,
    type GameOverPayload,
    type TournamentState,
} from "../../types/game";

const DEFAULT_AVATAR = "/api/avatars/default.svg";
const MEDALS = ["🥇", "🥈", "🥉", ""];

function nameOf(players: Record<number, GamePlayer>, userId: number) {
    return players[userId]?.displayName ?? `Player ${userId}`;
}

type DuelOverProps = {
    over: GameOverPayload;
    players: Record<number, GamePlayer>;
    offset: number;
};

// Between two duels: who won this one, and when the next one starts.
export function DuelOver({ over, players, offset }: DuelOverProps) {
    const nextIn = useRemainingMs(over.ts + TOURNAMENT_PAUSE_MS, offset);

    return (
        <section className="rounded-2xl bg-indigo-900 p-6 text-center" aria-live="polite">
            <h2 className="text-3xl font-bold">
                {over.winnerId === null
                    ? "Perfect tie: the duel is replayed!"
                    : `${nameOf(players, over.winnerId)} wins the duel!`}
            </h2>
            <ul className="mt-6 flex justify-center gap-6 text-slate-300">
                {over.ranking.map((r) => (
                    <li key={r.userId}>
                        {nameOf(players, r.userId)}: {r.score} pts
                        {r.forfeit && " (left)"}
                    </li>
                ))}
            </ul>
            <p className="mt-6 text-slate-300">
                Next duel in {Math.max(1, Math.ceil(nextIn / 1000))}s…
            </p>
        </section>
    );
}

type ChampionProps = {
    tournament: TournamentState;
    players: Record<number, GamePlayer>;
    myId: number | undefined;
    isHost: boolean;
    hostName: string | undefined;
    pending: boolean;
    onNewTournament: () => void;
    onLeave: () => void;
};

export function Champion({ tournament, players, myId, isHost, hostName, pending, onNewTournament, onLeave }: ChampionProps) {
    const champion = tournament.winnerId;
    const ranking = standings(tournament); // [1st, 2nd, 3rd, 4th]

    return (
        <section aria-labelledby="champion-title" className="rounded-2xl bg-indigo-900 p-6 text-center">
            <p className="text-6xl" aria-hidden="true">🏆</p>
            <h2 id="champion-title" className="mt-4 text-3xl font-bold">
                {champion === null
                    ? "Tournament over"
                    : champion === myId
                      ? "You win the tournament!"
                      : `${nameOf(players, champion)} wins the tournament!`}
            </h2>
            {champion !== null && (
                <img src={players[champion]?.avatarUrl ?? DEFAULT_AVATAR} alt=""
                className="mx-auto mt-6 size-20 rounded-full object-cover ring-4 ring-yellow-300" />
            )}

            {ranking.length > 0 && (
                <ol className="mx-auto mt-8 max-w-sm space-y-2 text-left" aria-label="Final ranking">
                    {ranking.map((userId, i) => (
                        <li key={userId}
                        className={`flex items-center gap-3 rounded-xl p-3 ${userId === myId ? "bg-indigo-700" : "bg-indigo-950"}`}>
                            <span className="w-8 text-xl" aria-hidden="true">{MEDALS[i]}</span>
                            <span className="w-8 font-bold">{i + 1}.</span>
                            <span className="flex-1 truncate">{nameOf(players, userId)}</span>
                        </li>
                    ))}
                </ol>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                {isHost ? (
                    <button onClick={onNewTournament} disabled={pending}
                    className="rounded-lg bg-green-600 px-6 py-3 font-semibold hover:bg-green-500 disabled:opacity-40">
                        New tournament
                    </button>
                ) : (
                    <p className="self-center text-slate-300">
                        Waiting for {hostName ?? "the host"} to start a new tournament…
                    </p>
                )}
                <button onClick={onLeave} disabled={pending}
                className="rounded-lg border border-white/20 px-6 py-3 hover:bg-red-600 disabled:opacity-40">
                    Leave room
                </button>
            </div>
        </section>
    );
}
