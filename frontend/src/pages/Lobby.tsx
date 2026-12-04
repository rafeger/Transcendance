import { useState } from 'react';
import PublicRoomCard from '../components/lobby/PublicRoomCard';
import { useNavigate } from 'react-router-dom';
import CreateRoomForm from '../components/lobby/CreateRoomForm';
import { useRoom } from '../contexts/useRoom';
import type { CreateRoomInput, RoomResult } from '../contexts/RoomContext';
import type { RoomState } from '../types/room';
import { useTheme } from '../contexts/ThemeContext';
import { Card, Button, Input, useToast } from '../components/ui';
import { roomErrorMessage } from '../lib/roomErrors';

function Lobby() {
    const { theme } = useTheme();
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [codeQuiz, setCodeQuiz] = useState("");

    const [pending, setPending] = useState(false);
    const { rooms, currentRoom, createRoom, joinRoom } = useRoom();

    async function goToRoom(request: Promise<RoomResult<{ room: RoomState }>>) {
        setPending(true);
        const answer = await request;
        setPending(false);

        if (!answer.ok) {
            showToast({ variant: 'error', message: roomErrorMessage(answer.code) });
            return;
        }
        navigate(`/room/${answer.room.code}`);
    }

    function handleJoinLobby(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const code = codeQuiz.trim();
        if (!code) {
            return ;
        }
        goToRoom(joinRoom(code));
    }

    function handleRoom(code: string) {
        goToRoom(joinRoom(code));
    }

    function handleCreateRoom(input: CreateRoomInput) {
        goToRoom(createRoom(input));
    }

    return (
        <main className={`min-h-screen px-4 py-16 ${theme === 'dark' ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700 text-pink-500" : theme === 'light' ?
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200 text-emerald-400" :
    "bg-[#d9d3c4] text-yellow-950"}`}>
            <div className="mx-auto max-w-3xl">
            <h1 className="text-center text-4xl font-bold">Lobby Quiz Arena</h1>
                <p className="text-center mt-4">Join your friends be ready to play!</p>
            </div>

            {}
            {currentRoom && (
                <section className="mt-10 mx-auto max-w-3xl">
                    <Card padding="lg" className="flex items-center justify-between gap-4">
                        <p>You are in the room <strong>{currentRoom.name}</strong> ({currentRoom.code}).</p>
                        <Button onClick={() => navigate(`/room/${currentRoom.code}`)}>
                            Back to my room
                        </Button>
                    </Card>
                </section>
            )}

            <section className="mt-10 mx-auto max-w-3xl">
                <Card padding="lg" className={`${theme === 'dark'
                                ? "bg-surface" : theme === 'light'
                                ? "bg-pink-200" : "bg-yellow-50"}`}>
                    <CreateRoomForm onCreate={handleCreateRoom} />
                </Card>
            </section>

            <section className="mx-auto mt-6 max-w-xl">
                <Card as="article" padding="lg" className={`text-center ${theme === 'dark'
                                ? "bg-surface" : theme === 'light'
                                ? "bg-pink-200" : "bg-yellow-50"}`}>
                    <h2 className="text-2xl font-bold">Join a Room</h2>
                    <p className="mt-2 text-sm">
                        Enter the quiz code to join your friends
                    </p>

                    <form onSubmit={handleJoinLobby}
                    className="mt-6 flex flex-col gap-4 sm:flex-row">
                        <div className="flex">
                            <Input label="" type="text" placeholder="Enter the quiz code"
                            value={codeQuiz} onChange={(e) => setCodeQuiz(e.target.value)} />
                        </div>
                        <Button type="submit" loading={pending}
                        className='mt-1.5'>Join a room</Button>
                    </form>
                </Card>
            </section>

            <section className="mx-auto mt-12 max-w-5xl">
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-2xl font-bold">Public Rooms</h2>
                    <span className="text-sm">
                        {rooms.length} rooms available
                    </span>
                </div>

                {rooms.length === 0 ? (
                    <p className="text-center text-muted">
                        No public room yet. Create one!
                    </p>
                ) : (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                        {rooms.map((room) => (
                            <PublicRoomCard key={room.code} room={room}
                            onJoin={handleRoom} disabled={pending} />
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}

export default Lobby;
