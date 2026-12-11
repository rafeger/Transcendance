import type { RoomPlayer } from "../../types/room";
import { useTranslation } from "react-i18next";
const DEFAULT_AVATAR = "/api/avatars/default.svg";

type PlayerCardProps = {
    player: RoomPlayer;
    isCurrentPlayer: boolean;
    isHost: boolean;
    onRemove?: (playerId: number) => void;
}


function PlayerCard({ player, isCurrentPlayer, isHost, onRemove, }: PlayerCardProps) {
    const { t } = useTranslation();
    const isPlayerOnline = player.connected !== false;

    return (
        <div className={`flex items-center justify-between rounded-xl bg-indigo-950 p-4 transition-opacity ${
                    !isPlayerOnline ? "opacity-60" : ""
                }`}
            >
            <div className="flex items-center gap-3">
                <img 
                    src={player.avatarUrl ?? DEFAULT_AVATAR} 
                    alt={`${player.displayName}'s avatar`}
                    className="h-12 w-12 rounded-full object-cover" 
                />
                <div>
                    <div className="flex items-center gap-2">
                        <p className="font-semibold">
                            {player.displayName}
                            {isCurrentPlayer && ` ${t('player_card.you')}`}
                        </p>

                        <span 
                            title={isPlayerOnline ? t('player_card.online') : t('player_card.disconnected')}
                            className={`h-2.5 w-2.5 rounded-full ${
                                isPlayerOnline ? "bg-green-500" : "bg-red-500"
                                }`}
                        />

                        {!isPlayerOnline && (
                            <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-400">
                                {t('player_card.disconnected')}
                            </span>
                        )}
                    </div>

                    {isHost && (
                        <span className="text-sm text-yellow-400">{t('join_room.host')}</span>
                    )}
                </div>
            </div>

            <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-sm ${
                !isPlayerOnline
                    ? "bg-red-500/10 text-red-400"
                    : player.ready 
                        ? "bg-green-600/20 text-green-400" 
                        : "bg-slate-600/20 text-slate-400"
                }`}
                >
                    {!isPlayerOnline
                        ? t('player_card.disconnected')
                        : player.ready 
                            ? t('waiting_room.ready')
                            : t('waiting_room.not_ready')}
                </span>

                {isHost && onRemove && (
                    <button onClick={() => onRemove(player.userId)}
                    className="text-red-400 hover:text-red-300">{t('waiting_room.player_card.remove')}</button>
                )}
            </div>
        </div>
    );
}

export default PlayerCard;
