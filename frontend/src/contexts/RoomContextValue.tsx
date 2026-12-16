import { useEffect, useState, type ReactNode } from 'react';
import { socket } from '../lib/socket';
import { useAuth } from './useAuth';
import {
  RoomContext,
  type CreateRoomInput,
  type RoomResult,
} from './RoomContext';
import type {
  GameSnapshot,
  RoomSettings,
  RoomState,
  RoomSummary,
  SessionSyncResult,
} from '../types/game';
import type { ChatMessage } from '../types/chat';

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

  const { user } = useAuth();
  // connection state
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [isSynced, setIsSynced] = useState(false);
  // state rooms
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomState | null>(null);
  const [syncedGame, setSyncedGame] = useState<GameSnapshot | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  function sendMessage(content: string): void {
    const cleanContent = content.trim();

    if (!cleanContent || !currentRoom) return ;

    socket.emit('chatMessage', {
      content: cleanContent,
    });
  }
  function onChatMessage(message: ChatMessage) {
    setMessages((previous) => {
      if (previous.some((item) => item.id === message.id)) {
        return (previous);
      }
      return [...previous, message];
    });
  }
  // listen to server as long as open 
  useEffect(() => {
    // sync to server every connection
    async function sync() {
      const answer = await request<SessionSyncResult>('session:sync');
      if (answer.ok) {
        setRooms(answer.rooms);
        setCurrentRoom(answer.currentRoom);
        setSyncedGame(answer.currentGame);
        setIsSynced(true);
      }
    }
    function onConnect() {
      setIsConnected(true);
      setIsReconnecting(false);
      sync();
    }

    function onDisconnect(reason: string) {
      setIsSynced(false);
      setIsConnected(false); // déclenche bandeau "Reconnection..."

      if (reason !== 'io client disconnect') {
        setIsReconnecting(true);
      }
      else {
        setIsReconnecting(false);
      }
    }

    function onRoomState(room: RoomState) {
      setCurrentRoom(room);
    }

    function onRoomClosed({ code }: { code: string }) {
      setCurrentRoom((current) => current?.code === code ? null : current);
      setMessages((previous) => previous.filter((message) => message.roomCode !== code));
    }

    // my collegue's code : not nonnect: the server only accepts messages once it sent session:ready
    socket.on('session:ready', sync);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('lobby:rooms', setRooms);
    socket.on('room:state', onRoomState);
    socket.on('room:closed', onRoomClosed);
    socket.on('chatMessage', onChatMessage);

    if (socket.connected) {
      //setIsConnected(true);
      sync();
    }
      

    return () => {
      socket.off('session:ready', sync);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('lobby:rooms', setRooms);
      socket.off('room:state', onRoomState);
      socket.off('room:closed', onRoomClosed);
      socket.off('chatMessage', onChatMessage);
    };
  }, [user]);

  async function createRoom(input: CreateRoomInput) {
    const answer = await request<{ room: RoomState }>('room:create', input);
    if (answer.ok) {
      setCurrentRoom(answer.room);
      setMessages([]);
    }
    return answer;
  }

  async function joinRoom(code: string) {
    const answer = await request<{ room: RoomState }>('room:join', {
      roomCode: code,
    });
    if (answer.ok) {
      setCurrentRoom(answer.room);
      setMessages([]);
    }
    return answer;
  }

  async function leaveRoom() {
    const answer = await request('room:leave');
    if (answer.ok) { 
      setCurrentRoom(null);
      setMessages([]);
    }
    return answer;
  }

  function setReady(ready: boolean) {
    return request('room:ready', { ready });
  }

  function updateSettings(settings: RoomSettings) {
    return request('room:settings', settings);
  }

  function startTournament() {
    return request('tournament:start');
  }

  // function startGame() {
  //   return request('room:start');
  // }

  function rematch() {
    return request('room:rematch');
  }


  return (
    <RoomContext.Provider
      value={{
        rooms: user ? rooms : [],
        currentRoom: user ? currentRoom : null,
        syncedGame: user ? syncedGame : null,
        isSynced: user ? isSynced : false,
        isReconnecting: user ? isReconnecting : false,
        createRoom,
        joinRoom,
        leaveRoom,
        setReady,
        startTournament,
        isConnected,
        messages: user && currentRoom ? messages : [],
        sendMessage,
        updateSettings,
        rematch,
      }}
    >
      {children}
    </RoomContext.Provider>
  );
}
