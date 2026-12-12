import { ProgressBar } from "../ui";
import { useRemainingMs } from "../../hooks/useRemainingMs";

type GameTimerProps = {
    /** Fin de la question pour moi, en heure serveur (epoch ms) : + 5 s après un gel. */
    deadline: number;
    /** Gel : fin de l'arrêt du chrono (heure serveur), sinon null. */
    frozenUntil?: number | null;
    durationMs: number;
    /** Heure serveur − heure locale. */
    offset: number;
};

// Barre de temps de la question, calée sur l'heure du serveur.
// Purement visuelle : c'est le serveur qui décide si une réponse arrive à temps.
// Pendant un gel, le temps affiché reste figé : il vaut (échéance − fin du
// gel), puis le décompte reprend. Une seule formule couvre les deux cas.
function GameTimer({ deadline, durationMs, offset, frozenUntil = null }: GameTimerProps) {
    const untilDeadline = useRemainingMs(deadline, offset);
    const frozenLeft = useRemainingMs(frozenUntil, offset);
    const remaining = Math.max(0, untilDeadline - frozenLeft);
    const frozen = frozenLeft > 0;
    const seconds = Math.ceil(remaining / 1000);
    const variant = frozen ? "primary" : seconds <= 3 ? "danger" : seconds <= 5 ? "warning" : "primary";

    return (
        <div className={`flex items-center gap-3 ${frozen ? "rounded-lg ring-2 ring-cyan-300/70 ring-offset-4 ring-offset-panel papyrus:ring-info/70" : ""}`}>
            <ProgressBar className="flex-1" value={remaining} max={durationMs}
            label="Time left" valueText={`${seconds} seconds left${frozen ? ", timer frozen" : ""}`} variant={variant} />
            <span className="w-16 text-right font-mono text-lg tabular-nums" aria-hidden="true">
                {frozen && "❄️"}{seconds}s
            </span>
        </div>
    );
}

export default GameTimer;
