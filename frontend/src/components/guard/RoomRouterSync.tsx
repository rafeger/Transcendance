import { useRoom } from '../../contexts/useRoom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

export function RoomRouterSync() {

    const { currentRoom, isSynced } = useRoom();
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (!isSynced) return;

        if (currentRoom?.state === 'PLAYING') {
            const quizPath = `/quiz/${currentRoom.code}`;
            // const quizPath = `/quiz`;

            if (location.pathname !== quizPath) {
                navigate(quizPath, { replace: true});
            }
            
            return;
        }

        if (currentRoom?.state === 'LOBBY') {
            const roomPath = `/room/${currentRoom.code}`;
             if (location.pathname !== roomPath) {
                navigate(roomPath, { replace: true});
            }
            return;
        }

        if (!currentRoom && (location.pathname.startsWith('/quiz') || location.pathname.startsWith('/room'))) {
            navigate('/lobby', { replace: true});
        }

    }, [currentRoom, isSynced, location.pathname, navigate]);

    return null;

}