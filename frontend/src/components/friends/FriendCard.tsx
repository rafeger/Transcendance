import type { FriendUser, FriendRelationStatus, UserPresenceStatus } from '../../types/friends.ts';
import { Button } from '../ui';
import { Link } from 'react-router-dom'
import { useFriendStatus } from '../../contexts/usePresence.ts';

const DEFAULT_AVATAR = "/api/avatars/default.svg";

const PRESENCE_BADGE: Record<UserPresenceStatus,
{ dot: string, label: string, pill: string}
> = {
    online: {
        dot:    'bg-green-500',
        label:  'En ligne',
        pill:   'bg-green-500/15 text-green-500',
    },
    in_game: {
        dot:    'bg-amber-500 animate-pulse',
        label:  'En partie',
        pill:   'bg-amber-500/15 text-amber-500',
    },
    offline: {
        dot:    'bg-red-500',
        label:  'Hors ligne',
        pill:   'bg-red-500/15 text-red-500',
    },
};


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
    
    const status = useFriendStatus(friend.id);
    if (!friend) return null;
    const presence = friendState === 'FRIEND' ? PRESENCE_BADGE[status ?? 'offline']: null;
    // const isFriendOnline = friend.connected !== false;

        return (
        <div className={`flex items-center justify-between rounded-xl border border-border bg-surface p-4 text-fg transition-opacity ${
                    status === 'offline' && friendState === 'FRIEND' ? "opacity-60" : ""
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

                    {presence && (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${presence.pill}`}>
                        <span className={`h-2.5 w-2.5 rounded-full ${presence.dot}`}/>
                        {presence.label}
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