import { useState } from "react";
import { Card, Button } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import { useLeaderboard } from "../lib/stats";
import type { LeaderboardLine, LeaderboardSort } from "../types/stats";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Link } from "react-router-dom";


// libellés traduits dans le composant (clés ranking.sort_*)
const SORTS: { value: LeaderboardSort; label: string }[] = [
    { value: "score", label: "ranking.sort_points" },
    { value: "xp", label: "ranking.sort_xp" },
];

// la valeur classée en gros, le reste en dessous
const main = (t: TFunction, line: LeaderboardLine, sort: LeaderboardSort) =>
    sort === "xp" ? `${line.xp} XP` : `${line.score} ${t("ranking.pts")}`;
const details = (t: TFunction, line: LeaderboardLine, sort: LeaderboardSort) =>
    `${t("rewards_summary.level")} ${line.level} · ${sort === "xp" ? `${line.score} ${t("ranking.pts")} · ` : ""}${t("ranking.games_count", { count: line.gamesPlayed })} · ${line.wins} ${t("ranking.won")}`;

// Classement réel (API #28) : par points (puis victoires) ou par XP (#45) ;
// 10 joueurs par page, et ma ligne à part.
function Ranking() {
    const { user } = useAuth();
    const [sort, setSort] = useState<LeaderboardSort>("score");
    const [currentPage, setCurrentPage] = useState(1);
    const { data, isError } = useLeaderboard(currentPage, sort);
    const me = data?.me ?? null;
    const totalPages = Math.max(1, data?.meta.totalPages ?? 1);
    const { t } = useTranslation();

    return (
        <main className="min-h-screen bg-page px-4 py-12">
            <div className="mx-auto max-w-5xl">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <h1 className="text-3xl font-bold">{t('ranking.leaderboard')}</h1>
                    <div role="group" aria-label={t('ranking.sort_by')}
                    className="inline-flex gap-1 rounded-control border border-border bg-surface p-1">
                        {SORTS.map((option) => (
                            <button key={option.value} type="button"
                            aria-pressed={sort === option.value}
                            onClick={() => { setSort(option.value); setCurrentPage(1); }}
                            className="rounded-lg px-4 py-1.5 text-sm font-semibold text-fg transition-colors
                            hover:bg-fg/10 aria-pressed:bg-primary aria-pressed:text-white aria-pressed:hover:bg-primary
                            focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                                {t(option.label)}
                            </button>
                        ))}
                    </div>
                </div>
                <Card padding="md" className="mb-8 bg-surface">
                    <h2 className="mb-3 text-xl font-semibold">{t('ranking.ranking_text')}</h2>

                    {me ? (
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="font-semibold">
                                    {me.userName}
                                </p>
                                <p className="text-sm text-muted">
                                    {main(t, me, sort)} · {details(t, me, sort)}
                                </p>
                            </div>

                            <p className="text-2xl font-bold">
                                #{me.rank}
                            </p>
                        </div>
                    ) : (
                        <p>{data ? (sort === "xp" ? t('ranking.earn_XP') : t('ranking.finish')) : isError ? t('ranking.unavailable') : t('ranking.loading')}</p>
                    )}
                </Card>

                <Card padding="md" className='bg-surface'>
                    <h2 className="mb-6 text-xl font-semibold">{t('ranking.global')}</h2>
                    {data && data.data.length === 0 && (
                        <p className="text-center text-muted">
                            {sort === "xp" ? t('ranking.nobody') : t('ranking.no_finish')}
                        </p>
                    )}
                    <div className="space-y-3">
                        {data?.data.map((player) => {
                        const isMe = player.userId === user?.id;
                        return (
                        <div key={player.userId} className={`flex items-center justify-between gap-3 rounded-lg border p-4
                        ${isMe ? "border-primary bg-primary/20" : "border-muted"}`}
                        >
                            <div className="flex min-w-0 items-center gap-4">
                                <span className="w-8 font-bold">#{player.rank}</span>

                                <Link to={`/profile/${player.userName}`} className="shrink-0">
                                    <img 
                                        src={player.avatarUrl ?? "/api/avatars/default.svg"} 
                                        alt={`${player.userName}'s avatar`}  
                                        className="size-8 rounded-full object-cover transition-opacity hover:opacity-80"
                                    />
                                </Link>

                                <div className="min-w-0 truncate font-medium">
                                    <Link
                                        to={`/profile/${player.userName}`}
                                        className="hover:underline"
                                    >
                                        {player.userName}
                                    </Link>
                                    {isMe && (
                                        <span className="ms-2 text-sm text-primary">{t('ranking.you')}</span>
                                    )}
                                </div>
                            </div>

                            <span className="shrink-0 text-end font-semibold">{main(t, player, sort)}
                                <span className="block text-xs font-normal text-muted">
                                    {details(t, player, sort)}
                                </span>
                            </span>
                        </div>
                        );
                        })}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                        <Button type="button" variant="secondary"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((page) => page - 1)}>{t('ranking.previous')}</Button>

                        {Array.from({ length: totalPages }, (_, index) => index + 1)
                        .map((page) => (
                            <Button key={page} type="button" variant={currentPage === page ?
                            "primary" : "secondary"}
                            onClick={() => setCurrentPage(page)}>{page}</Button>
                        ))}

                        <Button type="button" variant="secondary"
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage((page) => page + 1)}>{t('ranking.next')}</Button>
                    </div>
                </Card>
            </div>
        </main>
    );
}

export default Ranking;