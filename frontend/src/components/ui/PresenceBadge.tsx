import { useFriendStatus } from '../../contexts/usePresence.ts';
import type { UserPresenceStatus } from '../../types/friends.ts';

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

type PresenceBadgeProps = {
    userId:             number;
    fallbackOffline?:   boolean;
};

export function PresenceBadge({ userId, fallbackOffline }: PresenceBadgeProps) {
    const status = useFriendStatus(userId);
    const resolveStatus = status ?? (fallbackOffline ? 'offline' : undefined);

    if (!resolveStatus) return null;

    const presence = PRESENCE_BADGE[resolveStatus];

    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${presence.pill}`}>
            <span className={`h-2 w-2 rounded-full ${presence.dot}`}/>
            {presence.label}
        </span>
    );
}
