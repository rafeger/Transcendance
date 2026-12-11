import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import {
  DEFAULT_SETTINGS,
  MIN_PLAYERS,
  TOURNAMENT_MIN_PLAYERS,
  TOURNAMENT_MAX_PLAYERS,
  type CreateRoomPayload,
  type ErrorCode,
  type PlayerProfile,
  type RoomSettings,
  type RoomState,
  type RoomSummary,
  type TournamentState,
} from '../game/protocol.js';

// Types et constantes déplacés dans game/protocol.ts (contrat partagé avec
// le front) ; ré-exportés ici pour ne rien casser chez ceux qui les importent.
export { MAX_PLAYERS, MIN_PLAYERS } from '../game/protocol.js';
export type {
  PlayerProfile,
  RoomPlayer,
  RoomState,
  RoomSummary,
} from '../game/protocol.js';

const CODE_LENGTH = 6;
// for ui reasons,  left 0 and O and I and 1 out to make sure that
// everyone cna read -- revoir avec equi[e]
// no await here or it's not atomic!!!!
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export type RoomErrorCode = Extract<
  ErrorCode,
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ALREADY_IN_ROOM'
  | 'INVALID_STATE'
  | 'NOT_HOST'
  | 'NOT_ENOUGH_PLAYERS'
>;

export class RoomError extends Error {
  constructor(readonly code: RoomErrorCode) {
    super(code);
  }
}

export type CreateRoomInput = CreateRoomPayload;

@Injectable()
export class RoomsService {
  private readonly logger = new Logger(RoomsService.name);
  private readonly rooms = new Map<string, RoomState>();
  // code --->>> room
  private readonly roomOfUser = new Map<number, string>();
  // userId --->>>>> code

  create(profile: PlayerProfile, input: CreateRoomInput): RoomState {
    if (this.roomOfUser.has(profile.userId)) {
      throw new RoomError('ALREADY_IN_ROOM');
    }
    if (
      input.mode === 'TOURNAMENT' &&
      input.maxPlayers < TOURNAMENT_MIN_PLAYERS
    ) {
      throw new RoomError('NOT_ENOUGH_PLAYERS');
    }

    if (
      input.mode === 'TOURNAMENT' &&
      input.maxPlayers > TOURNAMENT_MAX_PLAYERS
    ) {
      throw new RoomError('ROOM_FULL');
    }

    const room: RoomState = {
      code: this.newCode(),
      name: input.name,
      isPublic: input.isPublic,
      state: 'LOBBY',
      hostId: profile.userId,
      maxPlayers: input.maxPlayers,
      // réglages du formulaire de création, déjà vérifiés par la gateway
      settings: input.settings
        ? {
            questionCount: input.settings.questionCount,
            category: input.settings.category,
            difficulty: input.settings.difficulty,
            secondsPerQuestion: input.settings.secondsPerQuestion,
          }
        : { ...DEFAULT_SETTINGS },
      // the creator is connected (they just sent room:create)
      players: [{ ...profile, ready: false, connected: true }],
      mode: input.mode ?? 'CASUAL',
      tournament: null, // build when host enters but need to check with lea with start:room
    };
    this.rooms.set(room.code, room);
    this.roomOfUser.set(profile.userId, room.code);

    this.logger.log(`Room ${room.code} created by user=${profile.userId}`);
    return this.copy(room);
  }

  join(profile: PlayerProfile, rawCode: string): RoomState {
    const code = rawCode.trim().toUpperCase();
    const current = this.roomOfUser.get(profile.userId);

    if (current === code) {
      return this.copy(this.rooms.get(code)!);
    }
    if (current) {
      throw new RoomError('ALREADY_IN_ROOM');
    }

    const room = this.rooms.get(code);
    if (!room) throw new RoomError('ROOM_NOT_FOUND');
    if (room.state !== 'LOBBY') throw new RoomError('INVALID_STATE');
    if (room.players.length >= room.maxPlayers) {
      throw new RoomError('ROOM_FULL');
    }

    room.players.push({ ...profile, ready: false, connected: true });
    this.roomOfUser.set(profile.userId, code);

    this.logger.log(`User=${profile.userId} joined room ${code}`);
    return this.copy(room);
  }

  // return the room after leaving; null if user had no room
  // deleted is T if user was last guy there
  leave(userId: number): { room: RoomState; deleted: boolean } | null {
    const code = this.roomOfUser.get(userId);
    if (!code) return null;
    const room = this.rooms.get(code)!;

    room.players = room.players.filter((p) => p.userId !== userId);
    this.roomOfUser.delete(userId);

    if (room.players.length === 0) {
      this.rooms.delete(code);
      this.logger.log(`Room ${code} deleted (empty)`);
      return { room: this.copy(room), deleted: true };
    }

    if (room.hostId === userId) {
      room.hostId = room.players[0].userId; // earliest arrival
      this.logger.log(`Room ${code}: host transferred to user=${room.hostId}`);
    }
    return { room: this.copy(room), deleted: false };
  }

  setReady(userId: number, ready: boolean): RoomState {
    const room = this.findRoomOf(userId);
    if (!room || room.state !== 'LOBBY') throw new RoomError('INVALID_STATE');

    const player = room.players.find((p) => p.userId === userId);
    if (player) {
      player.ready = ready;
    }

    // tournament: the organiser starts it, not "allReady"
    const allReady =
      room.mode !== 'TOURNAMENT' &&
      room.players.length === room.maxPlayers &&
      room.players.every((p) => p.ready);
    if (allReady) {
      room.state = 'PLAYING';
      // first question + set timer quiz
    }

    return this.copy(room);
  }

  // room:settings - host only, in the lobby. Everyone (host included) is set
  // back to "not ready": they must agree to the new settings.
  updateSettings(userId: number, settings: RoomSettings): RoomState {
    const room = this.settingsRoomOf(userId);

    room.settings = { ...settings };
    for (const player of room.players) player.ready = false;
    this.logger.log(
      `Room ${room.code}: settings ${JSON.stringify(room.settings)}`,
    );
    return this.copy(room);
  }

  // throws like updateSettings would (INVALID_STATE / NOT_HOST): lets the
  // gateway refuse before asking the database how many questions exist
  assertCanEditSettings(userId: number): void {
    this.settingsRoomOf(userId);
  }

  private settingsRoomOf(userId: number) {
    const room = this.findRoomOf(userId);
    if (!room || room.state !== 'LOBBY') throw new RoomError('INVALID_STATE');
    if (room.hostId !== userId) throw new RoomError('NOT_HOST');
    return room;
  }

  // tournament:start - host only, room full and everyone ready
  startTournament(userId: number): RoomState {
    const room = this.findRoomOf(userId);
    if (!room || room.mode !== 'TOURNAMENT' || room.state !== 'LOBBY') {
      throw new RoomError('INVALID_STATE');
    }
    if (room.hostId !== userId) throw new RoomError('NOT_HOST');
    if (
      room.players.length < room.maxPlayers ||
      room.players.some((p) => !p.ready)
    ) {
      throw new RoomError('NOT_ENOUGH_PLAYERS');
    }
    room.state = 'PLAYING';
    this.logger.log(`Room ${room.code}: tournament started by user=${userId}`);
    return this.copy(room);
  }

  startByCode(code: string): RoomState {
    const room = this.getRoom(code);
    if (!room || room.state !== 'PLAYING') throw new RoomError('INVALID_STATE');
    const minPlayers =
      room.mode === 'TOURNAMENT' ? TOURNAMENT_MIN_PLAYERS : MIN_PLAYERS;
    if (
      room.players.length < minPlayers ||
      room.players.some((p) => !p.ready) ||
      room.players.length < room.maxPlayers
    ) {
      throw new RoomError('NOT_ENOUGH_PLAYERS');
    }

    this.logger.log(`Room ${room.code} started`);
    return this.copy(room);
  }

  setTournament(
    code: string,
    tournament: TournamentState | null,
  ): RoomState | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    room.tournament = tournament;
    return this.copy(room);
  }

  // end of a game (FINISHED) - the players stay in the room
  finish(code: string): RoomState | null {
    const room = this.rooms.get(code);
    if (!room || room.state !== 'PLAYING') return null;
    room.state = 'FINISHED';
    return this.copy(room);
  }

  // back to the LOBBY, everyone "not ready": failed start (not enough
  // questions...) or rematch. null if the room no longer exists.
  reopen(code: string): RoomState | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    room.state = 'LOBBY';
    room.tournament = null;
    for (const player of room.players) player.ready = false;
    return this.copy(room);
  }

  // presence (first tab opened / last tab closed). Returns the room only
  // when the flag really changed, so the caller knows whether to broadcast.
  setConnected(userId: number, connected: boolean): RoomState | null {
    const room = this.findRoomOf(userId);
    const player = room?.players.find((p) => p.userId === userId);
    if (!room || !player || player.connected === connected) return null;
    player.connected = connected;
    return this.copy(room);
  }

  // room:rematch - host only, after a game: back to the LOBBY with the
  // same players, everyone "not ready"
  rematch(userId: number): RoomState {
    const room = this.findRoomOf(userId);
    if (!room || room.state !== 'FINISHED')
      throw new RoomError('INVALID_STATE');
    if (room.hostId !== userId) throw new RoomError('NOT_HOST');
    room.state = 'LOBBY';
    room.tournament = null;
    for (const player of room.players) player.ready = false;
    this.logger.log(`Room ${room.code}: rematch`);
    return this.copy(room);
  }

  // a room by its code (copy), null if it no longer exists
  getRoom(code: string): RoomState | null {
    const room = this.rooms.get(code);
    return room ? this.copy(room) : null;
  }

  getRoomOf(userId: number): RoomState | null {
    const room = this.findRoomOf(userId);
    return room ? this.copy(room) : null;
  }

  setPlayerConnected(userId: number, connected: boolean): RoomState | null {
    const room = this.findRoomOf(userId);
    if (!room) return null;

    const player = room.players.find((p) => p.userId === userId);
    if (player) {
      player.connected = connected;
    }
    return this.copy(room);
  }

  updatePlayerProfile(
    userId: number,
    profile: PlayerProfile,
  ): RoomState | null {
    const room = this.findRoomOf(userId);
    if (!room) return null;

    const player = room.players.find((p) => p.userId === userId);
    if (player) {
      player.avatarUrl = profile.avatarUrl;
      player.displayName = profile.displayName;
    }
    return this.copy(room);
  }

  listPublic(): RoomSummary[] {
    return [...this.rooms.values()]
      .filter((room) => room.isPublic && room.state === 'LOBBY')
      .map((room) => ({
        code: room.code,
        name: room.name,
        hostName: room.players.find((p) => p.userId === room.hostId)!
          .displayName,
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        mode: room.mode,
      }));
  }

  private findRoomOf(userId: number): RoomState | undefined {
    const code = this.roomOfUser.get(userId);
    return code ? this.rooms.get(code) : undefined;
  }

  private newCode(): string {
    let code: string;
    do {
      code = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      }
    } while (this.rooms.has(code));
    return code;
  }

  // Callers get a copy, so nothing outside this service can mutate a room.
  private copy(room: RoomState): RoomState {
    return {
      ...room,
      settings: { ...room.settings },
      players: room.players.map((p) => ({ ...p })),
      tournament: room.tournament && {
        ...room.tournament,
        matches: room.tournament.matches.map((m) => ({
          ...m,
          playerIds: [...m.playerIds],
        })),
      },
    };
  }
}
