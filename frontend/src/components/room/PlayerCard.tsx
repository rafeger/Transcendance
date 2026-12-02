import type { RoomPlayer } from "../../types/room";
const DEFAULT_AVATAR = "/api/avatars/default.svg";

type PlayerCardProps = {
    player: RoomPlayer;
    isCurrentPlayer: boolean;
    isHost: boolean;
}

function PlayerCard({ player, isCurrentPlayer, isHost }: PlayerCardProps) {
    return (
        <div className="flex items-center justify-between rounded-xl bg-indigo-950 p-4">
            <div className="flex items-center gap-3">
                <img src={player.avatarUrl ?? DEFAULT_AVATAR}
                alt={`${player.displayName}'s avatar`}
                className="h-12 w-12 rounded-full object-cover" />

                <div>
                    <p className="font-semibold">{player.displayName}
                        {isCurrentPlayer && " (You)"}
                    </p>

                    {isHost && (
                        <span className="text-sm text-yellow-400">Host</span>
                    )}
                </div>
            </div>

            <span className={`rounded-full px-3 py-1 text-sm ${player.ready ?
                "bg-green-600/20 text-green-400" : "bg-slate-600/20 text-slate-400"
            }`}>{player.ready ? "Ready" : "Not ready"}</span>
        </div>
    );
}

export default PlayerCard;
