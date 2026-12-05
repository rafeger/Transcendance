import { ProgressBar } from "../ui";
import { useRemainingMs } from "../../hooks/useRemainingMs";

type GameTimerProps = {
    /** Fin de la question, en heure serveur (epoch ms). */
    deadline: number;
    durationMs: number;
    /** Heure serveur − heure locale. */
    offset: number;
};

// Barre de temps de la question, calée sur l'heure du serveur.
// Purement visuelle : c'est le serveur qui décide si une réponse arrive à temps.
function GameTimer({ deadline, durationMs, offset }: GameTimerProps) {
    const remaining = useRemainingMs(deadline, offset);
    const seconds = Math.ceil(remaining / 1000);
    const variant = seconds <= 3 ? "danger" : seconds <= 5 ? "warning" : "primary";

    return (
        <div className="flex items-center gap-3">
            <ProgressBar className="flex-1" value={remaining} max={durationMs}
            label="Time left" valueText={`${seconds} seconds left`} variant={variant} />
            <span className="w-10 text-right font-mono text-lg tabular-nums" aria-hidden="true">
                {seconds}s
            </span>
        </div>
    );
}

export default GameTimer;
