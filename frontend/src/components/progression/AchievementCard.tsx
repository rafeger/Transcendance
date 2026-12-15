import { ProgressBar } from '../ui';
import type { AchievementStatus } from '../../types/progression';
import { useTranslation } from 'react-i18next';

type Props = {
  achievement: AchievementStatus;
  /** Version courte (profil) : icône, nom et date. */
  compact?: boolean;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' });

// Un succès : débloqué (icône en couleur, date) ou pas encore (icône grisée,
// avancement pour ceux qui se cumulent). Le texte garde tout son contraste :
// seule l'icône est atténuée.
function AchievementCard({ achievement, compact = false }: Props) {
  const { t } = useTranslation();
  const { name, description, descriptionParams, icon, unlockedAt, progress } = achievement;
  const unlocked = unlockedAt !== null;

  return (
    <li
      className={`flex gap-3 rounded-card border bg-surface p-4 text-fg ${
        unlocked ? 'border-primary/60 shadow-sm' : 'border-dashed border-border'
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex size-12 shrink-0 items-center justify-center rounded-full text-2xl ${
          unlocked ? 'bg-primary/15' : 'bg-fg/5 opacity-50 grayscale'
        }`}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {t(name)}
          <span className="sr-only">{unlocked ? ' (unlocked)' : ' (locked)'}</span>
        </p>
        {!compact && <p className="text-sm text-muted">{t(description, descriptionParams ?? {})}</p>}
        {unlocked ? (
          <p className="mt-1 text-xs text-muted">{t('achievements.unlocked_at')} {formatDate(unlockedAt)}</p>
        ) : progress ? (
          <ProgressBar
            className="mt-2"
            value={progress.current}
            max={progress.goal}
            label={`${name} progress`}
            showLabel
            valueText={`${progress.current} / ${progress.goal}`}
          />
        ) : (
          <p className="mt-1 text-xs text-muted">{t('achievements.single_game')}</p>
        )}
      </div>
    </li>
  );
}

export default AchievementCard;
