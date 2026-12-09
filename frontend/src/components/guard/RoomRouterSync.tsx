import { useRoom } from '../../contexts/useRoom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';

export function RoomRouterSync() {

    const { currentRoom, isSynced } = useRoom();
    const location = useLocation();
    const navigate = useNavigate();

    //store if user was in room previously
    const wasInRoom = useRef<string | null>(null);

    useEffect(() => {
        if (!isSynced) return;

        const currentCode = currentRoom?.code ?? null;

        if (currentCode && currentCode !== wasInRoom.current) {
            wasInRoom.current = currentCode;
            const roomPath = `/room/${currentCode}`;
            if (location.pathname !== roomPath) {
                navigate(roomPath, {replace: true});
            }
            return;
        }

        if (!currentCode && wasInRoom.current !== null) {
            wasInRoom.current = null;
            if (location.pathname.startsWith('/room')) {
                navigate('/lobby', { replace: true});
            }
        }
    }, [currentRoom, isSynced]);

    return null;

}