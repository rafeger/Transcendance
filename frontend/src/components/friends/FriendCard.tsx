import type { FriendUser, FriendRelationStatus } from '../../types/friends.ts';
const DEFAULT_AVATAR = "/api/avatars/default.svg";


type FriendCardProps = {
    friend: FriendUser;
    friendState: FriendRelationStatus;

}

function FriendCard({ friend }: FriendCardProps) {
    const isFriendOnline = friend.connected !== false;

        return (
        <div className={`flex items-center justify-between rounded-xl bg-indigo-950 p-4 transition-opacity ${
                    !isFriendOnline ? "opacity-60" : ""
                }`}
            >
            <div className="flex items-center gap-3">
                <img 
                    src={friend.avatarUrl ?? DEFAULT_AVATAR} 
                    alt={`${friend.userName}'s avatar`}
                    className="h-12 w-12 rounded-full object-cover" 
                />
                <div>
                    <div className="flex items-center gap-2">
                        <p className="font-semibold">
                            {friend.userName}
                        </p>

                        <span 
                            title={isFriendOnline ? "Online" : "Disconnected"}
                            className={`h-2.5 w-2.5 rounded-full ${
                                isFriendOnline ? "bg-green-500" : "bg-red-500"
                                }`}
                        />

                        {!isFriendOnline && (
                            <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs font-medium text-red-400">
                                Disconnected
                            </span>
                        )}
                    </div>
            </div>

            <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-sm ${
                !isFriendOnline
                    ? "bg-green-600/20 text-green-400" 
                    : "bg-slate-600/20 text-slate-400"
                }`}
                >
                    {!isFriendOnline
                        ? "Offline" 
                        : "Online"}
                </span>

                {isHost && onRemove && (
                    <button onClick={() => onRemove(player.userId)}
                    className="text-red-400 hover:text-red-300">Remove</button>
                )}
            </div>
        </div>
    );




}

export default FriendCard;