import { Link } from 'react-router-dom';
import type { LevelProgress } from '../../types/progression';
import { useTranslation } from 'react-i18next';

type ProgressBarProps = {
    progress: LevelProgress;
    /** Lien vers l'explication des règles (page des succès). */
    showRulesLink?: boolean;
};

// Barre d'XP du joueur (#45) : niveau, XP gagnée dans le niveau en cours sur
// ce qu'il coûte, et ce qu'il reste à gagner.
function ProgressBar({ progress, showRulesLink = true }: ProgressBarProps) {
    const { t } = useTranslation();
    const currentXP = progress.xp - progress.levelXp;
    const requiredXP = progress.nextLevelXp - progress.levelXp;
    const percent = requiredXP > 0 ? Math.min(100, (currentXP / requiredXP) * 100) : 0;

    return (
        <div className="w-full rounded-xl border border-muted bg-surface p-5 mb-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-2xl font-bold">{t('profile.progress_bar.level')} {progress.level}</h2>
                </div>

                <span className="rounded-lg bg-purple-500/20 px-3 py-2 font-bold
                text-purple-500 papyrus:bg-raised papyrus:text-brand-2">{currentXP} / {requiredXP} XP</span>
            </div>

            <div className="h-4 w-full overflow-hidden rounded-full bg-slate-200
            dark:bg-slate-700 papyrus:bg-raised" role="progressbar"
            aria-label={`Level ${progress.level} progress`}
            aria-valuemin={0} aria-valuemax={requiredXP} aria-valuenow={currentXP}
            aria-valuetext={`${currentXP} of ${requiredXP} XP`}>
                <div className="h-full rounded-full bg-gradient-to-r from-purple-500
                to-cyan-400 transition-all duration-700 papyrus:from-brand-1 papyrus:to-primary
                motion-reduce:transition-none"
                style={{ width: `${percent}%` }} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>{progress.xp} {t('profile.progress_bar.total')}</span>
                <span>{requiredXP - currentXP} {t('profile.progress_bar.until')} {progress.level + 1}</span>
            </div>
            {showRulesLink && (
                <Link to="/achievements#rules"
                className="mt-2 inline-block text-sm font-medium text-fg underline decoration-primary underline-offset-4 hover:decoration-2">
                    {t('profile.progress_bar.how')}
                </Link>
            )}
        </div>
    );
}

export default ProgressBar;
