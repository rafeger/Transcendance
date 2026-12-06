// Types des salons : ils viennent maintenant du protocole du jeu (game.ts,
// copie de backend/src/game/protocol.ts). Ré-exportés ici pour que les
// imports existants (`../types/room`) continuent de marcher.
export type {
  Ack,
  AckError,
  ErrorCode as RoomErrorCode,
  RoomPlayer,
  RoomSettings,
  RoomState,
  RoomSummary,
  SessionSyncResult as SessionSync,
} from './game';
