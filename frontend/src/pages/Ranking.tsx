import { useState } from "react";
import { Card, Button } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import { useTheme } from "../contexts/ThemeContext";
import { useLeaderboard } from "../lib/stats";
import { useTranslation } from "react-i18next";

// Classement réel (API #28) : par points, puis victoires ; 10 joueurs par
// page, et ma ligne à part.
function Ranking() {
    const { user } = useAuth();
    const { isDark } = useTheme();
    const [currentPage, setCurrentPage] = useState(1);
    const { data, isError } = useLeaderboard(currentPage);
    const me = data?.me ?? null;
    const totalPages = Math.max(1, data?.meta.totalPages ?? 1);
    const { t } = useTranslation();

    return (
        <main className={`min-h-screen px-4 py-12 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
            <div className="mx-auto max-w-5xl">
                <h1 className="mb-8 text-3xl font-bold">{t('ranking.leaderboard')}</h1>
                <Card padding="md" className="mb-8 bg-surface">
                    <h2 className="mb-3 text-xl font-semibold">{t('ranking.ranking_text')}</h2>

                    {me ? (
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="font-semibold">
                                    {me.userName}
                                </p>
                                <p className="text-sm text-muted">
                                    {me.score} {t('ranking.pts')} · {me.gamesPlayed} {t('ranking.games')} · {me.wins} {t('ranking.won')}
                                </p>
                            </div>

                            <p className="text-2xl font-bold">
                                #{me.rank}
                            </p>
                        </div>
                    ) : (
                        <p>{data ? t('ranking.finish_to_rank') : isError ? t('ranking.unavailable') : t('ranking.loading')}</p>
                    )}
                </Card>

                <Card padding="md" className='bg-surface'>
                    <h2 className="mb-6 text-xl font-semibold">{t('ranking.global')}</h2>
                    {data && data.data.length === 0 && (
                        <p className="text-center text-muted">{t('ranking.no_finished')}</p>
                    )}
                    <div className="space-y-3">
                        {data?.data.map((player) => {
                        const isMe = player.userId === user?.id;
                        return (
                        <div key={player.userId} className={`flex items-center
                        justify-between gap-3 rounded-lg border p-4
                        ${isMe ? "border-primary bg-primary/20" :
                                                 "border-muted"
                        }`}>
                            <div className="flex min-w-0 items-center gap-4">
                                <span className="w-8 font-bold">#{player.rank}</span>
                                <img src={player.avatarUrl} alt="" className="size-8 rounded-full object-cover" />
                                <span className="truncate font-medium">{player.userName}
                                    {isMe && (
                                        <span className="ms-2 text-sm text-primary">{t('ranking.you')}</span>
                                    )}
                                </span>
                            </div>

                            <span className="shrink-0 text-end font-semibold">{player.score} {t('ranking.pts')}
                                <span className="block text-xs font-normal text-muted">
                                    {player.gamesPlayed} {t('ranking.games')} · {player.wins} {t('ranking.won')}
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