import type { RoomSummary } from "../../types/room";
import { useTranslation } from "react-i18next";

type Props = {
    room: RoomSummary;
    onJoin: (code: string) => void;
    disabled?: boolean;
};

export default function PublicRoomCard({ room, onJoin, disabled = false }: Props) {
    const { t } = useTranslation();
    const isFull = room.playerCount >= room.maxPlayers;

    return (
        <div className="rounded-xl border border-gray-700 bg-gray-900 p-4 papyrus:border-border papyrus:bg-surface">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">{room.name}</h3>
                <span className="text-sm text-green-400">
                    {room.mode === "TOURNAMENT" ? t('waiting_room.Tournament_Waiting') : t('waiting_room.Waiting')}
                </span>
                <h3 className="text-lg font-bold text-white papyrus:text-fg">{room.name}</h3>
                <span className="text-sm text-green-400 papyrus:text-good">{t('waiting_room.Waiting')}</span>
            </div>

            <div className="mt-3 flex justify-between text-sm text-gray-400 papyrus:text-muted">
                <span>{t('join_room.host')}: {room.hostName}</span>
                <span>{room.playerCount}/{room.maxPlayers} {t('join_room.players')}</span>
            </div>
            <p className="mt-2 text-sm text-slate-400 papyrus:text-muted">Code: {room.code}</p>

            <button onClick={() => onJoin(room.code)}
            disabled={isFull || disabled}
            className="mt-4 w-full rounded-lg border border-white/20 bg-blue-600 py-2
            hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 text-white
            papyrus:border-transparent papyrus:bg-primary papyrus:hover:bg-primary-hover">
                {isFull ? t('join_room.room_full') : t('join_room.join_room')}
            </button>
        </div>
    );
}
