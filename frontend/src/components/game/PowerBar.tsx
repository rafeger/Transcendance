import { POWER_STREAK, type PowerKind, type PowerLine, type PowerUse, type QuestionType } from "../../types/game";
import { useTranslation } from "react-i18next";

type PowerBarProps = {
    /** Ma réserve et mes séries (undefined avant la 1re révélation). */
    line: PowerLine | undefined;
    /** Mon pouvoir utilisé sur cette question. */
    myPower: PowerUse | null;
    questionType: QuestionType;
    /** Phase QUESTION, pas encore répondu, pas de pouvoir utilisé. */
    canUse: boolean;
    /** La révélation qui s'affiche vient de me donner un pouvoir. */
    justEarned: boolean;
    /** En attente de la réponse du serveur. */
    pending: boolean;
    /** Plus de série à suivre à la dernière question. */
    isLastQuestion: boolean;
    onUse: (power: PowerKind) => void;
};

const BUTTON =
    "rounded-lg border px-3 py-1.5 font-semibold transition-colors motion-reduce:transition-none " +
    "disabled:cursor-not-allowed disabled:opacity-40";

// Pouvoirs (GAME_SPEC §1.7) : une série de 3 bonnes réponses (ou de 3 ratées)
// en donne un, à utiliser avant de répondre : 50/50 ou gel du chrono.
function PowerBar({ line, myPower, questionType, canUse, justEarned, pending, isLastQuestion, onUse }: PowerBarProps) {
    const { t } = useTranslation();
    let content;
    if (myPower) {
        content = (
            <p className="text-info">
                {myPower.power === "freeze"
                    ? t('power_bar.froze')
                    : t('power_bar.50/50')}
            </p>
        );
    } else if (justEarned) {
<<<<<<< HEAD
        content = <p className="font-semibold text-yellow-200">{t('power_bar.power_earned')}</p>;
=======
        content = <p className="font-semibold text-warn">⚡ Power earned! Use it on one of the next questions.</p>;
>>>>>>> origin/main
    } else if (line?.available) {
        const isTrueFalse = questionType === "boolean";
        content = (
            <>
<<<<<<< HEAD
                <span className="font-semibold text-yellow-200">{t('power_bar.power_ready')}</span>
                <button type="button" onClick={() => onUse("fiftyFifty")}
                disabled={!canUse || pending || isTrueFalse}
                title={isTrueFalse ? t('power_bar.not_available') : t('power_bar.remove')}
                className={`${BUTTON} border-yellow-300/60 enabled:hover:bg-yellow-500/20`}>
                    50/50
                </button>
                <button type="button" onClick={() => onUse("freeze")} disabled={!canUse || pending}
                title={t('power_bar.stop_timer')}
                className={`${BUTTON} border-cyan-300/60 enabled:hover:bg-cyan-500/20`}>
                    {t('power_bar.freeze')}
                </button>
                {isTrueFalse && canUse && (
                    <span className="text-xs text-slate-400">{t('power_bar.no_50/50')}</span>
=======
                <span className="font-semibold text-warn">⚡ Power ready:</span>
                <button type="button" onClick={() => onUse("fiftyFifty")}
                disabled={!canUse || pending || isTrueFalse}
                title={isTrueFalse ? "Not available on a True / False question" : "Remove two wrong answers"}
                className={`${BUTTON} border-yellow-300/60 enabled:hover:bg-yellow-500/20 papyrus:border-warn/60 papyrus:enabled:hover:bg-warn/15`}>
                    50/50
                </button>
                <button type="button" onClick={() => onUse("freeze")} disabled={!canUse || pending}
                title="Stop your timer for 5 seconds"
                className={`${BUTTON} border-cyan-300/60 enabled:hover:bg-cyan-500/20 papyrus:border-info/60 papyrus:enabled:hover:bg-info/15`}>
                    ❄️ Freeze +5 s
                </button>
                {isTrueFalse && canUse && (
                    <span className="text-xs text-muted">No 50/50 on True / False.</span>
>>>>>>> origin/main
                )}
            </>
        );
    } else if (!isLastQuestion) {
        content = <StreakProgress line={line} />;
    } else {
        return null;
    }

    return (
        <div className="mb-4 flex min-h-11 flex-wrap items-center gap-2 rounded-xl bg-inset px-3 py-2 text-sm">
            {content}
        </div>
    );
}

// « 2/3 correct in a row » : où j'en suis de la prochaine série
function StreakProgress({ line }: { line: PowerLine | undefined }) {
    const { t } = useTranslation();
    const correct = line?.correctStreak ?? 0;
    const missed = line?.missedStreak ?? 0;
    const count = Math.max(correct, missed);
    const text = count === 0
        ? `${t('power_bar.next_power')}: ${POWER_STREAK} ${t('power_bar.correct_or')} ${POWER_STREAK} ${t('power_bar.missed_answers')}`
        : `${t('power_bar.next_power')}: ${count}/${POWER_STREAK} ${correct >= missed ? t('power_bar.correct') : t('power_bar.missed')} ${t('power_bar.in_a_row')}`;
    return (
        <p className="flex items-center gap-2 text-fg/80">
            <span aria-hidden="true" className="flex gap-1">
                {Array.from({ length: POWER_STREAK }, (_, i) => (
                    <span key={i} className={`size-2.5 rounded-full ${i < count ? "bg-yellow-300 papyrus:bg-warn" : "bg-fg/15"}`} />
                ))}
            </span>
            {text}
        </p>
    );
}

export default PowerBar;
