import { useContext } from 'react';
import { PresenceContext } from './PresenceContext';
import type { UserPresenceStatus } from '../types/friends';


export function usePresence() {
    const context = useContext(PresenceContext);

    if (!context) {
        throw new Error('usePresence must be used in PresenceProvider');
    }

    return context;
}

export function useFriendStatus(userId: number): UserPresenceStatus | undefined {
    const { getFriendStatus } = usePresence();
    return getFriendStatus(userId);

}