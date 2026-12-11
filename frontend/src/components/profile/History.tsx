import type { MatchSummary } from "../../types/stats";
import { Button, Card } from "../ui";
import { useTranslation } from "react-i18next";

type Props = {
    matches: MatchSummary[];
    /** Mon pseudo : les autres joueurs sont mes adversaires. */
    userName: string;
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
};

/** Résultat d'une partie vu par moi : forfait, nul (plusieurs au rang 1), gagné, ou rang. */
function resultOf(match: MatchSummary): string {
    if (match.forfeit) return "Left (forfeit)";
    const firsts = match.players.filter((p) => p.rank === 1).length;
    if (match.rank === 1) return firsts > 1 ? "Draw" : "Won";
    return `#${match.rank} / ${match.players.length}`;
}

// Historique des parties, 10 par page (la pagination est faite par le serveur).
function History({ matches, userName, page, totalPages, onPageChange }: Props) {
    const { t } = useTranslation();
    return (
        <section className="mt-10">
            <h2 className="mb-6 text-2xl font-bold">{t('profile.history.title')}</h2>

            {matches.length === 0 ? (
                <p className="text-center text-slate-400">{t('profile.history.no_match')}</p>
            ) : (
            <>
                <div className="space-y-4">{matches.map((match) => {
                    const opponents = match.players.filter((p) => p.userName !== userName);
                    const bestOpponent = Math.max(0, ...opponents.map((p) => p.score));
                    return (
                    <Card key={match.gameId} padding="md" className="bg-surface">
                        <div className="flex flex-wrap justify-between gap-2">
                            <div>
                                <p>{match.date ? new Date(match.date).toLocaleDateString("fr-FR") : "—"}
                                    {" · "}{match.category ?? "Mix"}{match.difficulty && ` · ${match.difficulty}`}</p>
                                <p>{t('profile.history.opponents')}: {opponents.map((p) => p.userName).join(", ") || "—"}</p>
                            </div>

                            <div className="text-right">
                                <p>Score: {match.score} - {bestOpponent}</p>
                                <p>{resultOf(match)} · {match.correctCount}/{match.questionCount} {t('profile.history.correct')}</p>
                            </div>
                        </div>
                    </Card>
                    );
                })}
                </div>

                {totalPages > 1 && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    <Button type="button" variant="secondary"
                    disabled={page === 1}
                    onClick={() => onPageChange(page - 1)}>{t('profile.history.previous')}</Button>

                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((n) => (
                        <Button key={n} type="button"
                        variant={page === n ? "primary" : "secondary"}
                        onClick={() => onPageChange(n)}>{n}</Button>
                    ))}

                    <Button type="button" variant="secondary"
                    disabled={page === totalPages}
                    onClick={() => onPageChange(page + 1)}>{t('profile.history.next')}</Button>
                </div>
                )}
            </>
        )}
        </section>
    );
}

export default History;
