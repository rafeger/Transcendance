import type { GamePlayer } from "../../lib/gameReducer";
import { lastRoundOf, matchName } from "../../lib/tournament";
import type { TournamentMatch, TournamentState } from "../../types/game";
import { useTranslation } from "react-i18next";

type TournamentBracketProps = {
    tournament: TournamentState;
    players: Record<number, GamePlayer>;
    myId: number | undefined;
};

function TournamentBracket({ tournament, players, myId }: TournamentBracketProps) {
    const { t } = useTranslation();
    // one group per stage, in playing order: Semi-finals, 3rd place, Final
    const lastRound = lastRoundOf(tournament.matches);
    const groups: { name: string; matches: TournamentMatch[] }[] = [];
    for (const match of tournament.matches) {
        const name = matchName(match.round, match.position, lastRound);
        const group = groups.at(-1);
        if (group?.name === name) group.matches.push(match);
        else groups.push({ name, matches: [match] });
    }

    return (
        <section aria-labelledby="bracket-title" className="rounded-2xl bg-indigo-900 p-4">
            <h2 id="bracket-title" className="mb-3 text-lg font-semibold">{t('bracket.title')}</h2>
            <div className="space-y-4">
                {groups.map((group) => (
                    <div key={group.name}>
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                            {group.name}
                        </h3>
                        <ol className="space-y-2">
                            {group.matches.map((match) => (
                                <MatchLine key={`${match.round}-${match.position}`} match={match}
                                players={players} myId={myId} />
                            ))}
                        </ol>
                    </div>
                ))}
            </div>
        </section>
    );
}

function MatchLine({ match, players, myId }: {
    match: TournamentMatch;
    players: Record<number, GamePlayer>;
    myId: number | undefined;
}) {
    const live = match.status === "LIVE";
    const walkover = match.status === "DONE" && match.gameId === null;
    const { t } = useTranslation();

    return (
        <li className={`rounded-xl p-2 text-sm ${live ? "bg-indigo-600 ring-2 ring-green-400" : "bg-indigo-950"}`}>
            <div className="flex items-center gap-2">
                <Slot userId={match.playerIds[0]} match={match} players={players} myId={myId} />
                <span className="text-xs text-slate-400">vs</span>
                <Slot userId={match.playerIds[1]} match={match} players={players} myId={myId} />
            </div>
            {live && <p className="mt-1 text-xs font-semibold text-green-300">{t('bracket.live')}</p>}
            {walkover && <p className="mt-1 text-xs text-slate-400">{t('bracket.won_by_forfeit')}</p>}
        </li>
    );
}

function Slot({ userId, match, players, myId }: {
    userId: number | null;
    match: TournamentMatch;
    players: Record<number, GamePlayer>;
    myId: number | undefined;
}) {
    if (userId === null) {
        return <span className="flex-1 truncate text-center text-slate-500">?</span>;
    }
    const { t } = useTranslation();
    const won = match.winnerId === userId;
    const lost = match.winnerId !== null && !won;
    const name = players[userId]?.displayName ?? `Player ${userId}`;
    return (
        <span className={`flex-1 truncate text-center ${won ? "font-bold text-yellow-300" : ""} ${lost ? "text-slate-500 line-through" : ""}`}>
            {name}{userId === myId && t('bracket.you')}
        </span>
    );
}

export default TournamentBracket;
