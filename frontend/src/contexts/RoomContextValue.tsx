import { useEffect, useState, type ReactNode } from 'react';
import { socket } from '../lib/socket';
import { useAuth } from './useAuth';
import {
  RoomContext,
  type CreateRoomInput,
  type RoomResult,
} from './RoomContext';
import type { RoomState, RoomSummary, SessionSync } from '../types/room';

const ANSWER_TIMEOUT_MS = 5_000;

async function request<T extends object = object>(
  event: string,
  payload: object = {},
): Promise<RoomResult<T>> {
  try {
    return await socket.timeout(ANSWER_TIMEOUT_MS).emitWithAck(event, payload);
  } catch {
    return { ok: false, code: 'NO_RESPONSE' };
  }
}

export function RoomProvider({ children }: { children: ReactNode }) {
  const [rooms, setRooms] = useState<Room[]>(() => {
    const savedRooms = sessionStorage.getItem('rooms');
    if (!savedRooms) return initialRooms;

    try {
      return JSON.parse(savedRooms) as Room[];
    }
    catch {
      return initialRooms;
    }
  });

  useEffect(() => {
    sessionStorage.setItem('rooms', JSON.stringify(rooms));
  }, [rooms]);

  const [currentPlayer] = useState<Player>(() => {

    let playerId = sessionStorage.getItem('playerId');

    if (!playerId || playerId.length !== 36) {
      playerId = crypto.randomUUID();
      sessionStorage.setItem('playerId', playerId);
    }

    return {
      id: playerId,
      username: 'You',
      avatar: '/avatars/default.png',
      isHost: false,
      isReady: false,
    };
  });
  const { user } = useAuth();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomState | null>(null);
  const [isSynced, setIsSynced] = useState(false);

  // listen tosserver as longas open 
  useEffect(() => {
    async function sync() {
      const answer = await request<SessionSync>('session:sync');
      if (answer.ok) {
        setRooms(answer.rooms);
        setCurrentRoom(answer.currentRoom);
        setIsSynced(true);
      }
    }

    function onDisconnect() {
      setIsSynced(false);
    }

    function onRoomState(room: RoomState) {
      setCurrentRoom(room);
    }

    function onRoomClosed({ code }: { code: string }) {
      setCurrentRoom((current) => (current?.code === code ? null : current));
    }

    // not nonnect: the server only accepts messages once it sent session:ready
    socket.on('session:ready', sync);
    socket.on('disconnect', onDisconnect);
    socket.on('lobby:rooms', setRooms);
    socket.on('room:state', onRoomState);
    socket.on('room:closed', onRoomClosed);

    if (socket.connected) sync();

    return () => {
      socket.off('session:ready', sync);
      socket.off('disconnect', onDisconnect);
      socket.off('lobby:rooms', setRooms);
      socket.off('room:state', onRoomState);
      socket.off('room:closed', onRoomClosed);
    };
  }, []);

    setRooms((currentRooms) => [...currentRooms, newRoom]);

    sessionStorage.setItem('activRoom', newRoom.code);
    return newRoom;
  }

  function joinRoom(code: string): Room | null {
    const room = getRoom(code);
    if (!room || room.status !== 'waiting') {
      return null;
    }
    
    const alreadyJoined = room.players.some(
      (player) => player.id === currentPlayer.id,
    );
    if (alreadyJoined) {
      sessionStorage.setItem('activRoom', room.code);
      return room;
    }
    if (room.players.length >= room.maxPlayers) {
      return null;
    }

    const updatedRoom: Room = {
      ...room,
      players: [...room.players, currentPlayer],
    };
    setRooms((currentRooms) =>
      currentRooms.map((currentRoom) =>
        currentRoom.id === room.id ? updatedRoom : currentRoom,
      ),
    );
   
    return updatedRoom;
  }

  function leaveRoom(code: string) {
    sessionStorage.removeItem('activRoom');

    const room = getRoom(code);
    if (!room) return;
    
    const remainingPlayers = room.players.filter(
      (player) => player.id !== currentPlayer.id,
    );
    if (
      room.players.some(
        (player) => player.id === currentPlayer.id && player.isHost,
      )
    ) {
      setRooms((currentRooms) =>
        currentRooms.filter((currentRoom) => currentRoom.id !== room.id),
    );
    return;
    }
    setRooms((currentRooms) =>
      currentRooms.map((currentRoom) =>
        currentRoom.id === room.id
          ? { ...currentRoom, players: remainingPlayers }
          : currentRoom,
      ),
    );
  async function createRoom(input: CreateRoomInput) {
    const answer = await request<{ room: RoomState }>('room:create', input);
    if (answer.ok) setCurrentRoom(answer.room);
    return answer;
  }

  async function joinRoom(code: string) {
    const answer = await request<{ room: RoomState }>('room:join', {
      roomCode: code,
    });
    if (answer.ok) setCurrentRoom(answer.room);
    return answer;
  }

  async function leaveRoom() {
    const answer = await request('room:leave');
    if (answer.ok) setCurrentRoom(null);
    return answer;
  }

  function setReady(ready: boolean) {
    return request('room:ready', { ready });
  }

  return (
    <RoomContext.Provider
      value={{
        rooms: user ? rooms : [],
        currentRoom: user ? currentRoom : null,
        isSynced: user ? isSynced : false,
        createRoom,
        joinRoom,
        leaveRoom,
        setReady,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}
