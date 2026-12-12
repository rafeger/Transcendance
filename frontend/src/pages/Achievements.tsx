import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Card } from "../components/ui";
import { useAuth } from "../contexts/useAuth";
import { useProgress, useProgressionRules } from "../lib/progression";
import ProgressBar from "../components/profile/ProgressBar";
import AchievementCard from "../components/progression/AchievementCard";

// Page des succès (#45) : niveau, les 12 succès (débloqués ou non, avec leur
// avancement) et les règles de progression, tirées de l'API pour rester
// alignées sur le calcul du serveur.
function Achievements() {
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
                <h1 className="mb-2 text-3xl font-bold">Achievements</h1>
                {isError && <p className="text-error">Could not load your progress.</p>}
                {!data && !isError && <p>Loading…</p>}

                {data && (
                    <>
                        <p className="mb-6 text-muted">
                            {data.unlocked} of {data.total} unlocked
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
                    <h2 id="rules-title" className="mb-4 text-2xl font-bold">How progression works</h2>

                    {rules && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <Card as="article" padding="md" className="bg-surface">
                                <h3 className="mb-3 text-lg font-semibold">Earning XP</h3>
                                <p className="mb-3 text-sm text-muted">After each game:</p>
                                <dl className="space-y-2 text-sm">
                                    <div className="flex justify-between gap-3">
                                        <dt>Finishing the game (no forfeit)</dt>
                                        <dd className="font-semibold">+{rules.xp.participation}</dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt>Each correct answer (kept if you leave)</dt>
                                        <dd className="font-semibold">+{rules.xp.perCorrectAnswer}</dd>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                        <dt>Winning the game</dt>
                                        <dd className="font-semibold">+{rules.xp.victory}</dd>
                                    </div>
                                </dl>
                                {example !== null && (
                                    <p className="mt-3 text-sm text-muted">
                                        A win with 6 correct answers: {rules.xp.participation} + 6 × {rules.xp.perCorrectAnswer} + {rules.xp.victory} = {example} XP.
                                    </p>
                                )}
                            </Card>

                            <Card as="article" padding="md" className="bg-surface">
                                <h3 className="mb-3 text-lg font-semibold">Levels</h3>
                                <p className="mb-3 text-sm text-muted">
                                    Each level costs {rules.levelCost.step} XP more than the previous one:
                                    {" "}{rules.levelCost.base} XP for level 2, then {rules.levelCost.base + rules.levelCost.step},
                                    {" "}{rules.levelCost.base + 2 * rules.levelCost.step}…
                                </p>
                                <table className="w-full text-sm">
                                    <caption className="sr-only">Total XP needed for each level</caption>
                                    <thead>
                                        <tr className="text-left text-muted">
                                            <th scope="col" className="pb-1 font-medium">Level</th>
                                            <th scope="col" className="pb-1 text-right font-medium">Total XP</th>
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
                                <h3 className="mb-3 text-lg font-semibold">Achievements</h3>
                                <ul className="list-disc space-y-2 pl-5 text-sm">
                                    <li>Each achievement unlocks once, at the end of a game, and stays on your profile.</li>
                                    <li>Some build up over several games: a bar shows how far you are.</li>
                                    <li>Others are feats to pull off in a single game.</li>
                                </ul>
                                <p className="mt-3 text-sm">
                                    The{" "}
                                    <Link to="/ranking" className="font-medium underline decoration-primary underline-offset-4 hover:decoration-2">
                                        leaderboard
                                    </Link>{" "}
                                    can be sorted by XP.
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
