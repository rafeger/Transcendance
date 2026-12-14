import type { FriendUser, FriendRelationStatus } from '../../types/friends.ts';
import { Button } from '../ui';
import { Link } from 'react-router-dom'

const DEFAULT_AVATAR = "/api/avatars/default.svg";


type FriendCardProps = {
    friend: FriendUser;
    friendState: FriendRelationStatus;
    onRemove?: (userId: number) => void;
    onCancel?: () => void;
    onAccept?: () => void;
    onRefuse?: () => void;
    onAdd?: (userId: number) => void;
}

function FriendCard({ friend, friendState, onRemove, onCancel, onAccept, onRefuse, onAdd }: FriendCardProps) {
    
    if (!friend) return null;
    const isFriendOnline = friend.connected !== false;

        return (
        <div className={`flex items-center justify-between rounded-xl border border-border bg-surface p-4 text-fg transition-opacity ${
                    !isFriendOnline ? "opacity-60" : ""
                }`}
            >
            <div className="flex items-center gap-3">
                <Link to={`/profile/${friend.userName}`}>
                    <img 
                        src={friend.avatarUrl ?? DEFAULT_AVATAR} 
                        alt={`${friend.userName}'s avatar`}
                        className="h-12 w-12 rounded-full object-cover transition-opacity hover:opacity-80" 
                        />
                </Link>
                <div className="flex items-center gap-2">
                    <Link 
                    to={`/profile/${friend.userName}`}
                    className="font-semibold hover:underline"
                    >
                        {friend.userName}
                    </Link>
                    <span 
                        title={isFriendOnline ? "Online" : "Disconnected"}
                        className={`h-2.5 w-2.5 rounded-full ${
                            isFriendOnline ? "bg-green-500" : "bg-red-500"
                            }`}
                    />
                    {!isFriendOnline && (
                        <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-500">
                            Disconnected
                        </span>
                    )}
                </div>
                <p className="flex flex-wrap gap-2 text-xs text-muted">
                    Membre depuis {new Date(friend.createdAt).toLocaleDateString('fr-FR')}
                </p>
                <p className="text-xs text-slate-400">
                    {friend.gamesPlayed} parties • {friend.totalScore} pts
                </p>
            </div>

            <div className="flex items-center gap-3">
                { friendState === 'FRIEND' &&
                <>
                <span className="rounded-full bg-emerald-500/40 px-3 py-1 text-xs font-medium text-emerald-500">
                Ami
                </span>
                {onRemove && (
                    <Button onClick={() => onRemove(friend.id)}
                    className="text-sm text-red-400 hover:text-red-300"
                    >
                    Retirer
                </Button>
                )}
                </>
                }

                { friendState === 'SENT' && (
                    <>
                    <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-500">
                    Demande Envoyée
                    </span>
                    {onCancel && (
                        <Button onClick={() => onCancel()}
                        className="text-sm text-red-400 hover:text-red-300"
                        >
                            Annuler
                        </Button>
                    )}
                    </>
                )}

                { friendState === 'RECEIVED' && (
                    <>
                    <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-500">
                    Demande Reçue
                    </span>

                    { onAccept && (
                        <Button onClick={() => onAccept()}
                        className="text-sm text-emerald-400 hover:text-emerald-300"
                        >
                            Accepter
                        </Button>
                    )}

                    { onRefuse && (
                        <Button onClick={() => onRefuse()}
                        className="text-sm text-red-400 hover:text-red-300"
                        >
                            Refuser
                        </Button>
                    )}
                    </>
                )}

                { friendState === 'NONE' && onAdd && (
                    <>
                    <Button type="button" variant="primary" size="md"
                    onClick={() => onAdd(friend.id)}
                    >
                        Ajouter
                    </Button>
                    </>
                )}
            </div>
        </div>
    );
}

export default FriendCard;