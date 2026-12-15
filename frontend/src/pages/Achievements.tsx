import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Card } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import { useProgress, useProgressionRules } from "../lib/progression";
import ProgressBar from "../components/profile/ProgressBar";
import AchievementCard from "../components/progression/AchievementCard";
import { useTranslation } from "react-i18next";

// Page des succès (#45) : niveau, les 12 succès (débloqués ou non, avec leur
// avancement) et les règles de progression, tirées de l'API pour rester
// alignées sur le calcul du serveur.
function Achievements() {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { data, isError } = useProgress(user?.userName);
    const { data: rules } = useProgressionRules();
    const { hash } = useLocation();

    // /achievements#rules (lien de la barre d'XP) : défile jusqu'aux règles
    // une fois la page affichée
    const loaded = Boolean(data && rules);
    useEffect(() => {
        if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    }, [loaded, hash]);

    const xp = rules?.xp;
    const example = xp ? xp.participation + 6 * xp.perCorrectAnswer + xp.victory : null;

    return (
        <main className="min-h-screen bg-page px-4 py-12">
            <div className="mx-auto max-w-5xl">
                <h1 className="mb-2 text-3xl font-bold">{t('achievements.title')}</h1>
                {isError && <p className="text-error">{t('achievements.error')}</p>}
                {!data && !isError && <p>{t('achievements.loading')}</p>}

                {data && (
                    <>
                        <p className="mb-6 text-muted">
                            {data.unlocked} {t('achievements.of')} {data.total} {t('achievements.unlocked')}
                        </p>
                        <ProgressBar progress={data.progress} showRulesLink={false} />

                        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {data.achievements.map((achievement) => (
                                <AchievementCard key={achievement.code} achievement={achievement} />
                            ))}
                        </ul>
                    </>
                )}

                <section id="rules" aria-labelledby="rules-title" className="mt-12 scroll-mt-6">
                    <h2 id="rules-title" className="mb-4 text-2xl font-bold">{t('achievements.how')}</h2>

                    {rules && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <Card as="article" padding="md" className="bg-surface">
                                <h3 className="mb-3 text-lg font-semibold">{t('achievements.earning_xp')}</h3>
                                <p className="mb-3 text-sm text-muted">{t('achievements.after')}</p>
                                <dl className="space-y-2 text-sm">
                                    <div className="flex justify-between gap-3">
                                        <dt>{t('achievements.finishing')}</dt>
                                        <dd className="font-semibold">+{rules.xp.participation}</dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt>{t('achievements.each')}</dt>
                                        <dd className="font-semibold">+{rules.xp.perCorrectAnswer}</dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt>{t('achievements.winning')}</dt>
                                        <dd className="font-semibold">+{rules.xp.victory}</dd>
                                    </div>
                                </dl>
                                {example !== null && (
                                    <p className="mt-3 text-sm text-muted">
                                        {t('achievements.a_win')} {rules.xp.participation} {t('achievements.+6x')} {rules.xp.perCorrectAnswer} + {rules.xp.victory} = {example} XP.
                                    </p>
                                )}
                            </Card>

                            <Card as="article" padding="md" className="bg-surface">
                                <h3 className="mb-3 text-lg font-semibold">{t('achievements.levels')}</h3>
                                <p className="mb-3 text-sm text-muted">
                                    {t('achievements.each_level')} {rules.levelCost.step} {t('achievements.more_than')}
                                    {" "}{rules.levelCost.base} {t('achievements.for_level')} {rules.levelCost.base + rules.levelCost.step},
                                    {" "}{rules.levelCost.base + 2 * rules.levelCost.step}…
                                </p>
                                <table className="w-full text-sm">
                                    <caption className="sr-only">{t('achievements.total')}</caption>
                                    <thead>
                                        <tr className="text-left text-muted">
                                            <th scope="col" className="pb-1 font-medium">{t('achievements.level')}</th>
                                            <th scope="col" className="pb-1 text-right font-medium">{t('achievements.total_xp')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rules.levels.slice(1, 10).map((row) => (
                                            <tr key={row.level} className="border-t border-border">
                                                <td className="py-1">{row.level}</td>
                                                <td className="py-1 text-right">{row.xp}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </Card>

                            <Card as="article" padding="md" className="bg-surface">
                                <h3 className="mb-3 text-lg font-semibold">{t('achievements.title')}</h3>
                                <ul className="list-disc space-y-2 pl-5 text-sm">
                                    <li>{t('achievements.each_achieve')}</li>
                                    <li>{t('achievements.some')}</li>
                                    <li>{t('achievements.others')}</li>
                                </ul>
                                <p className="mt-3 text-sm">
                                    {t('achievements.the')}{" "}
                                    <Link to="/ranking" className="font-medium underline decoration-primary underline-offset-4 hover:decoration-2">
                                        {t('achievements.leaderboard')}
                                    </Link>{" "}
                                    {t('achievements.sorted')}
                                </p>
                            </Card>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}

export default Achievements;
