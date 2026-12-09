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
import { useTranslation } from 'react-i18next';

function Lobby() {
    const { isDark } = useTheme();
    const navigate = useNavigate();
    const { showToast } = useToast();
    const [codeQuiz, setCodeQuiz] = useState("");
    const { t } = useTranslation();

    const [pending, setPending] = useState(false);
    const { rooms, currentRoom, createRoom, joinRoom } = useRoom();

    async function goToRoom(request: Promise<RoomResult<{ room: RoomState }>>) {
        setPending(true);
        const answer = await request;
        setPending(false);

        if (!answer.ok) {
            // QUESTIONS_UNAVAILABLE : le message dit combien il y en a
            showToast({ variant: 'error', message: roomErrorMessage(answer.code, answer) });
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
        <main className={`min-h-screen px-4 py-16 ${isDark ?
    "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
    "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
            <div className="mx-auto max-w-3xl">
            <h1 className="text-center text-4xl font-bold">Lobby Quiz Arena</h1>
                <p className="text-center mt-4">{t('quiz.text_join')}</p>
            </div>

            {}
            {currentRoom && (
                <section className="mt-10 mx-auto max-w-3xl">
                    <Card padding="lg" className="flex items-center justify-between gap-4">
                        <p>{t('join_room.text_notif')} <strong>{currentRoom.name}</strong> ({currentRoom.code}).</p>
                        <Button onClick={() => navigate(`/room/${currentRoom.code}`)}>
                            {t('join_room.button')}
                        </Button>
                    </Card>
                </section>
            )}

            <section className="mt-10 mx-auto max-w-3xl">
                <Card padding="lg" className={`${isDark
                                ? "bg-purple-600"
                                : "bg-pink-200"}`}>
                    <CreateRoomForm onCreate={handleCreateRoom} />
                </Card>
            </section>

            <section className="mx-auto mt-6 max-w-xl">
                <Card as="article" padding="lg" className={`text-center ${isDark
                                ? "bg-purple-600"
                                : "bg-pink-200"}`}>
                    <h2 className="text-2xl font-bold">{t('join_room.title')}</h2>
                    <p className="mt-2 text-sm">
                        {t('join_room.text')}
                    </p>

                    <form onSubmit={handleJoinLobby}
                    className="mt-6 flex flex-col gap-4 sm:flex-row">
                        <div className="flex">
                            <Input label="" type="text" placeholder={t('join_room.placeholder')}
                            value={codeQuiz} onChange={(e) => setCodeQuiz(e.target.value)} />
                        </div>
                        <Button type="submit" loading={pending}>{t('join_room.title')}</Button>
                    </form>
                </Card>
            </section>

            <section className="mx-auto mt-12 max-w-5xl">
                <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-2xl font-bold">{t('join_room.public')}</h2>
                    <span className="text-sm">
                        {rooms.length} {t('join_room.available')}
                    </span>
                </div>

                {rooms.length === 0 ? (
                    <p className="text-center text-muted">
                        {t('join_room.no_public')}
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
