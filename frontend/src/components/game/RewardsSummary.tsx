import { ProgressBar } from "../ui";
import type { PlayerRewards } from "../../types/game";
import { achievementText } from "../../lib/progression";
import { useTranslation } from "react-i18next";

// Sur le podium : ce que la partie m'a rapporté (#45). XP poste par poste
// (les règles, appliquées à ma partie), barre du niveau, succès débloqués.
function RewardsSummary({ rewards }: { rewards: PlayerRewards }) {
    const { t } = useTranslation();
    const { breakdown, xpGained, progress, previousLevel, achievements } = rewards;
    const parts = [
        breakdown.participation > 0 && `${t('rewards_summary.xp_finished')} +${breakdown.participation}`,
        breakdown.correctAnswers > 0 && `${t('rewards_summary.xp_correct')} +${breakdown.correctAnswers}`,
        breakdown.victory > 0 && `${t('rewards_summary.xp_victory')} +${breakdown.victory}`,
    ].filter(Boolean);
    const inLevel = progress.xp - progress.levelXp;
    const needed = progress.nextLevelXp - progress.levelXp;
    const levelUp = progress.level > previousLevel;

    return (
        <div className="mx-auto mt-6 max-w-md rounded-xl bg-inset p-4 text-start">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-2xl font-bold text-good">+{xpGained} XP</span>
                {parts.length > 0 && <span className="text-sm text-fg/80">{parts.join(" · ")}</span>}
            </p>
            <ProgressBar className="mt-3" value={inLevel} max={needed} showLabel
            label={levelUp ? `${t('rewards_summary.level_up')} ${t('rewards_summary.level')} ${progress.level}` : `${t('rewards_summary.level')} ${progress.level}`}
            valueText={`${inLevel} / ${needed} XP`} />
            {achievements.length > 0 && (
                <>
                    <h3 className="mt-4 text-sm font-semibold">{t('rewards_summary.unlocked')}</h3>
                    <ul className="mt-2 flex flex-wrap gap-2">
                        {achievements.map((a) => {
                            const { name, description } = achievementText(t, a);
                            return (
                                <li key={a.code} title={description}
                                className="rounded-full border border-good/50 bg-good/10 px-3 py-1 text-sm">
                                    <span aria-hidden="true">{a.icon}</span> {name}
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
        </div>
    );
}

export default RewardsSummary;
