import { createContext } from 'react';
import type {
  Ack,
  GameSnapshot,
  RoomSettings,
  RoomState,
  RoomSummary,
} from '../types/game';
import type { ChatMessage } from '../types/chat';

// pqges from UseRoom

// answer to a request: the server's answer, or norep when no came
// back (not connected, server down, payload refused by dto).
export type RoomResult<T extends object = object> =
  Ack<T> | { ok: false; code: 'NO_RESPONSE' };

export type CreateRoomInput = {
  name: string;
  maxPlayers: number;
  isPublic: boolean;
  /** Réglages choisis dans le formulaire (sinon ceux par défaut). */
  settings?: RoomSettings;
};

export type RoomContextType = {

  rooms: RoomSummary[];
  currentRoom: RoomState | null;
  /** Partie du salon reçue au dernier session:sync (reconnexion, F5). */
  syncedGame: GameSnapshot | null;
  isSynced: boolean;
  isConnected: boolean;

  messages: ChatMessage[];
  sendMessage: (content: string) => void;
  
  createRoom: (
    input: CreateRoomInput,
  ) => Promise<RoomResult<{ room: RoomState }>>;
  joinRoom: (code: string) => Promise<RoomResult<{ room: RoomState }>>;
  leaveRoom: () => Promise<RoomResult>;
  setReady: (ready: boolean) => Promise<RoomResult>;
  /** Hôte, dans le LOBBY : catégorie, difficulté, nombre de questions. */
  updateSettings: (settings: RoomSettings) => Promise<RoomResult>;
  /** Hôte : lance la partie (au moins 2 joueurs, tous prêts). */
  //startRoom: () => Promise<RoomResult>;
  /** Hôte, après une partie : retour au LOBBY avec les mêmes joueurs. */
  rematch: () => Promise<RoomResult>;
};

export const RoomContext = createContext<RoomContextType | undefined>(
  undefined,
);
