import { createContext } from 'react';
import type { Ack, RoomState, RoomSummary } from '../types/room';

// pqges from UseRoom

// answer to a request: the server's answer, or norep when no came
// back (not connected, server down, payload refused by dto).
export type RoomResult<T extends object = object> =
  Ack<T> | { ok: false; code: 'NO_RESPONSE' };

export type CreateRoomInput = {
  name: string;
  maxPlayers: number;
  isPublic: boolean;
};

export type RoomContextType = {
  // rooms: Room[];
  // createRoom: (name: string, maxPlayers: number) => Room;
  // joinRoom: (code: string) => Room | null;
  // leaveRoom: (code: string) => void;
  // removePlayer: (code: string, playerId: string) => boolean;
  // startRoom: (code: string) => boolean;
  // getRoom: (code: string) => Room | undefined;
  // toggleReady: (code: string) => void;
  // currentPlayer: Player;
  rooms: RoomSummary[];
  currentRoom: RoomState | null;
  isSynced: boolean;
  isConnected: boolean;
  
  createRoom: (
    input: CreateRoomInput,
  ) => Promise<RoomResult<{ room: RoomState }>>;
  joinRoom: (code: string) => Promise<RoomResult<{ room: RoomState }>>;
  leaveRoom: () => Promise<RoomResult>;
  setReady: (ready: boolean) => Promise<RoomResult>;
};

export const RoomContext = createContext<RoomContextType | undefined>(
  undefined,
);
