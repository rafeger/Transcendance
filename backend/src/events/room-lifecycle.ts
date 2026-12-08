// Points d'accroche entre les salons (EventsGateway) et le jeu (GameGateway).
//
// EventsGateway gère les connexions et les départs ; GameGateway a besoin d'en
// être prévenu (forfait, joueur déconnecté) et de répondre à quelques
// questions (délai de grâce, état de la partie). GameModule importe
// EventsModule, pas l'inverse : c'est donc GameGateway qui s'enregistre ici,
// au démarrage, plutôt qu'EventsGateway qui l'appellerait directement.

import type { GameSnapshot, RoomState, Ack } from '../game/protocol.js';
import { LOBBY_GRACE_MS } from '../game/protocol.js';

export interface RoomLifecycleHooks {
  /** Délai avant de retirer de ce salon un joueur qui n'a plus d'onglet. */
  graceMs(room: RoomState): number;
  /** Premier onglet ouvert (connected = true) ou dernier fermé (false). */
  presenceChanged(userId: number, room: RoomState, connected: boolean): void;
  /** Le joueur a quitté le salon (room:leave ou fin du délai de grâce). */
  playerLeft(userId: number, room: RoomState, roomDeleted: boolean): void;
  /** État de la partie du salon pour ce joueur (session:sync), sinon null. */
  gameSnapshot(userId: number, room: RoomState): GameSnapshot | null;

  onAllReady?: (code: string) => Promise<Ack>;
}

/** Sans jeu branché : 5 s de grâce partout, aucune partie. */
export const DEFAULT_ROOM_HOOKS: RoomLifecycleHooks = {
  graceMs: () => LOBBY_GRACE_MS,
  presenceChanged: () => {},
  playerLeft: () => {},
  gameSnapshot: () => null,
  onAllReady: async () => ({ ok: true }),
};
