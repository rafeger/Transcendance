import { 
    useState, 
    useEffect,
    useCallback, 
    type ReactNode, } from 'react';
import { socket } from '../lib/socket';
import type { UserPresenceStatus } from '../types/friends';
import { PresenceContext } from './PresenceContext';


export function PresenceProvider({ children }: { children: ReactNode }) {
    const [statuses, setStatuses] = useState<Record<number, UserPresenceStatus>>({});

    useEffect(() => {
        const handleSessionReady = (payload: {
            userId: number;
            friendsStatuses?: Record<number, UserPresenceStatus>;
        }) => {
            if (payload.friendsStatuses) {
                setStatuses(payload.friendsStatuses);
            }
        };

        const handleFriendStatus = (payload: {
            userId: number,
            status: UserPresenceStatus;
        }) => {
            setStatuses((prev) => ({
                ...prev,
                [payload.userId]: payload.status,
            }));
        };

        const handleFriendRemoved = (payload: { removedByUserId: number }) => {
            setStatuses((prev) => {      
                const next = { ...prev };
                delete next[payload.removedByUserId];
                return next;
            });
        };

        const handleDisconnect = () => {
            setStatuses({});
        };

        socket.on('session:ready', handleSessionReady);
        socket.on('friend:status', handleFriendStatus);
        socket.on('friend:removed', handleFriendRemoved);
        socket.on('disconnect',handleDisconnect);

        if (socket.connected) {
            socket.emit('session:sync', 
                (res?: { ok: boolean; friendsStatuses?: Record<number, UserPresenceStatus> }) => {
                    if (res?.ok && res.friendsStatuses) {
                        setStatuses(res.friendsStatuses);
                    }
                });
        }

        return () => {
            socket.off('session:ready', handleSessionReady);
            socket.off('friend:status', handleFriendStatus);
            socket.off('friend:removed', handleFriendRemoved);
            socket.off('disconnect',handleDisconnect);
        };
    }, []);

    const getFriendStatus = useCallback((userId: number): UserPresenceStatus | undefined => 
        statuses[userId], [statuses]);

    const removedFriendStatuses = useCallback((userId: number) => {
        setStatuses((prev) => {
            const next = {...prev};
            delete next[userId];
            return next;
        });
    }, []);

    return (
        <PresenceContext.Provider
            value={{
                statuses,
                getFriendStatus,
                removedFriendStatuses
            }}
        >
            { children }
        </PresenceContext.Provider>
    );
}