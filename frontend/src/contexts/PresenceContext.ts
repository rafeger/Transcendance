import { createContext } from 'react';
import type { UserPresenceStatus } from '../types/friends';


export type PresenceContextType = {
    statuses: Record<number, UserPresenceStatus>;
    getFriendStatus: (userId: number) => UserPresenceStatus | undefined;
    removedFriendStatuses: (userId: number) => void;
};

export const PresenceContext = createContext<PresenceContextType | undefined>(undefined);