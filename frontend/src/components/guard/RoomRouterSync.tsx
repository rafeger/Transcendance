import { useRoom } from '../../contexts/useRoom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';

export function RoomRouterSync() {

    const { currentRoom, isSynced } = useRoom();
    const location = useLocation();
    const navigate = useNavigate();

    //store if user was in room previously
    const wasInRoom = useRef(false);

    useEffect(() => {
        if (!isSynced) return;

        if (currentRoom) {
            wasInRoom.current = true;
            const roomPath = `/room/${currentRoom.code}`;
            if (location.pathname !== roomPath) {
                navigate(roomPath, {replace: true});
            }
            return;
        }

        if (wasInRoom.current) {
            wasInRoom.current = false;
            if (location.pathname.startsWith('/room')) {
                navigate('/lobby', { replace: true});
            }
        }
    }, [currentRoom, isSynced, location.pathname, navigate]);

    return null;

}