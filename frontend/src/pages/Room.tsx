import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useRoom } from "../contexts/useRoom";
import { useAuth } from "../contexts/useAuth";
import { useToast } from "../components/ui";
import { roomErrorMessage } from "../lib/roomErrors";
import PlayerCard from "../components/room/PlayerCard";
import SettingsPanel from "../components/room/SettingsPanel";
import GameScreen from "../components/game/GameScreen";
import type { RoomSettings } from "../types/game";
import { useTheme } from "../contexts/ThemeContext";
import { useTranslation } from "react-i18next";

function Room() {
    const { t } = useTranslation();
    const { isDark } = useTheme();
    const { code = "" } = useParams();
    const navigate = useNavigate();
    const { showToast } = useToast();
    const { user } = useAuth();
    const { currentRoom, isSynced, joinRoom, leaveRoom, setReady, updateSettings } = useRoom();
    // true while waiting for the server: buttons are disabled in between
    const [pending, setPending] = useState(false);

    // not loaded yet (first load, refresh): wait for the server. During a
    // reconnection we already know the room: keep showing it (the banner
    // of the layout says we are reconnecting) instead of a blank page
    if (!isSynced && !currentRoom) {
        return (
            <main className="min-h-screen bg-slate-950 p-10 text-white">
                <p>Loading…</p>
            </main>
        );
    }

    // im in no room: i opened an invite link, or i just left this room
    //    (maybe from another tab). choose i for me
    if (!currentRoom) {
        async function handleJoin() {
            setPending(true);
            const answer = await joinRoom(code);
            setPending(false);
            if (!answer.ok) {
                showToast({ variant: "error", message: roomErrorMessage(answer.code, answer) });
            }
        }

        return (
            <main className="min-h-screen bg-slate-950 p-10 text-white">
                <p>You are not in the room {code.toUpperCase()}.</p>
                <div className="mt-4 flex gap-3">
                    <button onClick={handleJoin} disabled={pending}
                    className="rounded-lg bg-blue-600 px-4 py-2 hover:bg-blue-500 disabled:opacity-40">
                        Join this room
                    </button>
                    <button onClick={() => navigate("/lobby")}
                    className="rounded-lg border border-white/20 px-4 py-2">
                        Back to Lobby
                    </button>
                </div>
            </main>
        );
    }

// im in this room show me
    const room = currentRoom;

    // partie lancée ou terminée : écran de jeu (retour ici au rematch)
    if (room.state !== "LOBBY") {
        return <GameScreen room={room} />;
    }

    const me = room.players.find((player) => player.userId === user?.id);
    const host = room.players.find((player) => player.userId === room.hostId);
    const readyCount = room.players.filter((player) => player.ready).length;
    const isHost = room.hostId === user?.id;
    // même règle que le serveur (RoomsService.start)
    //const canStart = room.players.length >= MIN_PLAYERS && readyCount === room.players.length;
    const notReadyPlayer = room.players.filter((player) => !player.ready).map((player) => player.displayName);
    // même règle que le serveur (RoomsService.setReady) : la partie part
    // toute seule quand le salon est plein et que tout le monde est prêt
    const missingPlayers = room.maxPlayers - room.players.length;

    async function handleLeaveRoom() {
        setPending(true);
        const answer = await leaveRoom();
        setPending(false);
        if (!answer.ok) {
            showToast({ variant: "error", message: roomErrorMessage(answer.code) });
            return;
        }
        navigate("/lobby");
    }

    async function handleSettings(settings: RoomSettings) {
        setPending(true);
        const answer = await updateSettings(settings);
        setPending(false);
        if (!answer.ok) {
            showToast({ variant: "error", message: roomErrorMessage(answer.code, answer) });
        }
    }

    // async function handleStart() {
    //     setPending(true);
    //     const answer = await startGame();
    //     setPending(false);
    //     if (!answer.ok) {
    //         showToast({ variant: "error", message: roomErrorMessage(answer.code, answer) });
    //     }
    // }

    async function handleToggleReady() {
        setPending(true);
        const answer = await setReady(!me?.ready);
        setPending(false);
        if (!answer.ok) {
            showToast({ variant: "error", message: roomErrorMessage(answer.code, answer) });
        }
    }

    return (
        <main className={`min-h-screen px-4 py-16 text-white ${isDark ?
        "bg-gradient-to-r from-violet-700 via-indigo-700 to-cyan-700" :
        "bg-gradient-to-r bg-blue-200 via-cyan-200 to-emerald-200"}`}>
            <div className="mx-auto max-w-3xl">

                <h1 className="text-center text-4xl font-bold">
                    {t('waiting_room.title')}
                </h1>

                <p className="mt-4 text-center text-slate-400">
                    {t('waiting_room.code')}: {room.code}
                    {!room.isPublic && ` ${t('waiting_room.private')}`}
                </p>

                <section className="mt-10 rounded-2xl bg-indigo-900 p-6">

                    {/*room information*/}
                    <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-semibold">
                            {room.name}
                        </h2>

                        <span className="text-green-400">
                            {readyCount}/{room.players.length} {t('waiting_room.ready')}
                        </span>
                    </div>

                    {/* chqnges by itself when the host leaves (host transfer) */}
                    <p className="mt-4 text-slate-300">
                        {t('waiting_room.host')}: {host?.displayName}
                    </p>

                    {/* plyrs list, in order */}
                    <h3 className="mt-8 text-xl font-semibold">
                        {t('waiting_room.players')} ({room.players.length}/{room.maxPlayers})
                    </h3>

                    <div className="mt-5 space-y-3">
                        {room.players.map((player) => (
                            <PlayerCard key={player.userId} player={player}
                            isCurrentPlayer={player.userId === user?.id}
                            isHost={player.userId === room.hostId} />
                        ))}
                    </div>

                    {/* réglages de la partie : l'hôte les change, les autres les voient */}
                    <h3 className="mt-8 text-xl font-semibold">{t('create_room.game_settings')}</h3>
                    <div className="mt-4">
                        <SettingsPanel settings={room.settings} isHost={isHost}
                        disabled={pending} onChange={handleSettings} />
                    </div>

                    {/* lancement : l'hôte, quand tout le monde est prêt 
                    {isHost ? (
                        */}
                        <div className="mt-8">
                            {/*
                                <button onClick={handleStart} disabled={pending || !canStart}
                                className="w-full rounded-lg bg-green-600 py-3 text-lg font-semibold hover:bg-green-500 disabled:opacity-40">
                                Start the game
                            </button>
                            */}
                            {missingPlayers > 0 ? (
                                <p className="mt-2 text-center text-sm text-slate-400">
                                    {t('waiting_room.waiting')} {missingPlayers} {t('waiting_room.more')}{missingPlayers > 1 ? "s" : ""}: {t('waiting_room.starts')} ({room.maxPlayers} players) {t('waiting_room.everyone')}
                                </p>
                            ) : notReadyPlayer.length > 0 ?(
                                <p className="text-center text-slate-300">
                                    {t('waiting_room.waiting')} {notReadyPlayer.join(", ")} {t('waiting_room.to_be_ready')}
                                </p>
                            ) : (
                                <p className="mt-8 text-center text-slate-300">
                                    {t('waiting_room.starting')}
                                </p>
                            )}
                        </div>

                    {/* leqave room */}
                    <button
                        onClick={handleLeaveRoom}
                        disabled={pending}
                        className="mt-8 w-full rounded-lg border border-white/20 py-3 hover:bg-red-600 disabled:opacity-40"
                    >
                        {t('waiting_room.leave')}
                    </button>

                    <button onClick={handleToggleReady} disabled={pending}
                    className="mt-6 rounded-lg bg-blue-600 px-2 py-3 hover:bg-blue-500 disabled:opacity-40">
                        {me?.ready ? t('waiting_room.not_ready') : t('waiting_room.ready')}
                    </button>
                </section>
            </div>
        </main>
    );
}

export default Room;
