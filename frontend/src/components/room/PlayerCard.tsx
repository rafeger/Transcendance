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
    onRemove?: (playerId: string) => void;

}

function PlayerCard({ player, isCurrentPlayer, isHost, onRemove, }: PlayerCardProps) {

    const isPlayerOnline = player.connected !== false;

    return (
        <div className={`flex items-center justify-between rounded-xl bg-indigo-950 p-4 transition-opacity ${
                    !isPlayerOnline ? "opacity-60" : ""
                }`}
            >
            <div className="flex items-center gap-3">
                <img 
                    src={player.avatar} 
                    alt={`${player.username}'s avatar`}
                    className="h-12 w-12 rounded-full object-cover" 
                />
                <div>
                    <p className="font-semibold">{player.displayName}
                        {isCurrentPlayer && " (You)"}
                    </p>
                    <div className="flex items-center gap-2">
                        <p className="font-semibold">
                            {player.username}
                            {isCurrentPlayer && " (You)"}
                        </p>

                        <span 
                            title={isPlayerOnline ? "Online" : "Disconnected"}
                            className={`h-2.5 w-2.5 rounded-full ${
                                isPlayerOnline ? "bg-green-500" : "bg-red-500"
                                }`}
                        />

                        {!isPlayerOnline && (
                            <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-400">
                                Disconnected
                            </span>
                        )}
                    </div>

                    {isHost && (
                        <span className="text-sm text-yellow-400">Host</span>
                    )}
                </div>
            </div>

            <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-sm ${
                !isPlayerOnline
                    ? "bg-red-500/10 text-red-400"
                    : player.isReady 
                        ? "bg-green-600/20 text-green-400" 
                        : "bg-slate-600/20 text-slate-400"
                }`}
                >
                    {!isPlayerOnline
                        ? "Offline" 
                        : player.isReady 
                            ? "Ready" 
                            : "Not ready"}
                </span>

                {isHost && !player.isHost && onRemove && (
                    <button onClick={() => onRemove(player.id)}
                    className="text-red-400 hover:text-red-300">Remove</button>
                )}
            </div>
        </div>
    );
}

export default PlayerCard;
