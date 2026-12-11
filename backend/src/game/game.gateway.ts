// Gateway du jeu (GAME_SPEC v2, §2.3 à §2.5) : lance une partie dans un
// salon, relaie les réponses et les pouvoirs au moteur et diffuse ses
// messages au salon.
//
// Elle partage le serveur socket.io (et donc l'authentification au
// handshake) avec EventsGateway : un socket est déjà authentifié ici.

import {
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  UseFilters,
  UsePipes,
} from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { EventsGateway } from '../events/events.gateway.js';
import {
  GATEWAY_OPTIONS,
  createWsValidationPipe,
  roomChannel,
} from '../events/gateway-options.js';
import { RoomsService } from '../events/rooms.service.js';
import { userIdOf } from '../events/socket-auth.js';
import { SocketRegistryService } from '../events/socket-registry.services.js';
import { WsAckExceptionFilter } from '../events/ws-ack-exception.filter.js';
import { NotEnoughQuestionsError } from '../questions/questions.service.js';
import { AnswerDto, UsePowerDto } from './game.dto.js';
import { GameSetupService } from './game-setup.service.js';
import { GameResultsService } from './game-results.service.js';
import {
  GameSession,
  type SessionEmit,
  type SessionResult,
} from './game-session.js';
import {
  GAME_GRACE_MS,
  LOBBY_GRACE_MS,
  type Ack,
  type GameSnapshot,
  type PowerUse,
  type RoomState,
} from './protocol.js';
import { SkipThrottle } from '@nestjs/throttler';

@SkipThrottle()
@WebSocketGateway(GATEWAY_OPTIONS)
@UsePipes(createWsValidationPipe())
@UseFilters(new WsAckExceptionFilter())
export class GameGateway implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GameGateway.name);

  // code du salon -> partie en cours, ou terminée (gardée pour l'écran de
  // fin après un F5) jusqu'au rematch ou à la suppression du salon
  private readonly sessions = new Map<string, GameSession>();

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly rooms: RoomsService,
    private readonly registry: SocketRegistryService,
    private readonly events: EventsGateway,
    private readonly setup: GameSetupService,
    private readonly results: GameResultsService,
  ) {}

  // Branche le jeu sur les événements des salons (voir room-lifecycle.ts),
  // et clôt les parties restées IN_PROGRESS d'un précédent démarrage.
  async onModuleInit(): Promise<void> {
    await this.results
      .cancelStaleGames()
      .catch((error: unknown) =>
        this.logger.error('Could not cancel stale games', String(error)),
      );
    this.events.setLifecycleHooks({
      graceMs: (room) =>
        room.state === 'PLAYING' ? GAME_GRACE_MS : LOBBY_GRACE_MS,
      presenceChanged: (userId, room, connected) =>
        this.handlePresence(userId, room, connected),
      playerLeft: (userId, room, roomDeleted) =>
        this.handlePlayerLeft(userId, room, roomDeleted),
      gameSnapshot: (userId, room) => this.snapshotFor(userId, room),
      onAllReady: (code: string) => this.startRoom(code),
    });
  }

  /// need to fill in from socket events:

  // TOURNAMENTS:

  // async onGameFinished(room, result){
  //   if (isFini)
  // }

  /**
   * room:start — hôte, au moins 2 joueurs, tous prêts.
   * Le salon est verrouillé (PLAYING) AVANT les accès à la base : pendant la
   * préparation, personne ne peut rejoindre ni changer son statut.
   */
  // @SubscribeMessage('room:start')
  // async handleStart(@ConnectedSocket() client: Socket): Promise<Ack> {
  async startRoom(code: string): Promise<Ack> {
    // const userId = userIdOf(client);
    // RoomError (NOT_HOST, NOT_ENOUGH_PLAYERS…) → accusé via le filtre
    const locked = this.rooms.startByCode(code);
    // const code = locked.code;
    this.events.emitRoomState(locked);
    if (locked.isPublic) this.events.emitLobbyRooms(); // il quitte la liste
    let prepared;
    try {
      prepared = await this.setup.prepare(locked);
    } catch (error) {
      this.reopen(code);
      if (error instanceof NotEnoughQuestionsError) {
        return {
          ok: false,
          code: 'QUESTIONS_UNAVAILABLE',
          available: error.available,
        };
      }
      throw error; // INTERNAL_ERROR (loggé par le filtre)
    }

    // le salon a pu se vider pendant la préparation
    const room = this.rooms.getRoom(code);
    if (!room || room.state !== 'PLAYING' || room.players.length < 2) {
      this.reopen(code);
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS' };
    }

    const emit: SessionEmit = (event, payload) => {
      this.server.to(roomChannel(code)).emit(event, payload);
    };
    const session = new GameSession({
      gameId: prepared.gameId,
      players: room.players.map((p) => p.userId),
      questions: prepared.questions,
      emit,
      isConnected: (id) => this.registry.isConnected(id),
      questionDurationMs: room.settings.secondsPerQuestion * 1000,
      onFinished: (result) => this.handleFinished(code, result),
    });
    this.sessions.set(code, session);
    this.logger.log(
      `Room ${code}: game ${prepared.gameId} started (${room.players.length} players, ${prepared.questions.length} questions)`,
    );
    session.start();
    return { ok: true };
  }

  /** answer:submit — relayé au moteur de la partie du joueur. */
  @SubscribeMessage('answer:submit')
  handleAnswer(
    @MessageBody() dto: AnswerDto,
    @ConnectedSocket() client: Socket,
  ): Ack {
    const userId = userIdOf(client);
    const session = this.sessionOf(userId);
    if (!session) return { ok: false, code: 'INVALID_STATE' };
    return session.submitAnswer(userId, dto.questionIndex, dto.choiceId);
  }

  /** power:use — 50/50 ou gel sur la question en cours (§1.7). */
  @SubscribeMessage('power:use')
  handlePower(
    @MessageBody() dto: UsePowerDto,
    @ConnectedSocket() client: Socket,
  ): Ack<{ use: PowerUse }> {
    const userId = userIdOf(client);
    const session = this.sessionOf(userId);
    if (!session) return { ok: false, code: 'INVALID_STATE' };
    return session.usePower(userId, dto.questionIndex, dto.power);
  }

  @SubscribeMessage('tournament:start')
  handleTournamentStart(@ConnectedSocket() client: Socket): Ack {
    const room = this.rooms.startTournament(userIdOf(client)); // for the organisateur part that is in ticket
    this.events.emitRoomState(room);
    if (room.isPublic) this.events.emitLobbyRooms();
    // TODO : build the bracket - launch the first duel
    return { ok: true };
  }

  /** room:rematch — hôte, après une partie : retour au LOBBY, mêmes joueurs. */
  @SubscribeMessage('room:rematch')
  handleRematch(@ConnectedSocket() client: Socket): Ack {
    const userId = userIdOf(client);
    const room = this.rooms.rematch(userId); // NOT_HOST / INVALID_STATE
    this.sessions.get(room.code)?.dispose();
    this.sessions.delete(room.code);
    this.events.emitRoomState(room);
    if (room.isPublic) this.events.emitLobbyRooms(); // de nouveau joignable
    return { ok: true };
  }

  // arrêt du serveur : les parties en cours sont annulées en base
  async onModuleDestroy(): Promise<void> {
    const running = [...this.sessions.values()].filter((s) => !s.isFinished);
    for (const session of this.sessions.values()) session.dispose();
    this.sessions.clear();
    await Promise.all(running.map((s) => this.cancelInDb(s.gameId)));
  }

  // -------------------------------------------------------------------------

  private sessionOf(userId: number): GameSession | undefined {
    const room = this.rooms.getRoomOf(userId);
    return room ? this.sessions.get(room.code) : undefined;
  }

  private emitToRoom(code: string, event: string, payload: object): void {
    this.server.to(roomChannel(code)).emit(event, payload);
  }

  // un joueur perd (ou retrouve) son dernier onglet pendant la partie : le
  // moteur ne l'attend plus, les autres voient son état et le délai de 15 s
  private handlePresence(
    userId: number,
    room: RoomState,
    connected: boolean,
  ): void {
    const session = this.sessions.get(room.code);
    if (!session || session.isFinished) return;
    session.presenceChanged();
    const ts = Date.now();
    if (connected) {
      this.emitToRoom(room.code, 'player:reconnected', { ts, userId });
    } else {
      this.emitToRoom(room.code, 'player:disconnected', {
        ts,
        userId,
        graceUntil: ts + GAME_GRACE_MS,
      });
    }
  }

  // départ du salon (room:leave, ou 15 s sans revenir) : forfait pendant une
  // partie ; salon supprimé : la partie s'arrête
  private handlePlayerLeft(
    userId: number,
    room: RoomState,
    roomDeleted: boolean,
  ): void {
    const session = this.sessions.get(room.code);
    if (!session) return;
    if (roomDeleted) {
      const wasRunning = !session.isFinished;
      session.dispose();
      this.sessions.delete(room.code);
      if (wasRunning) void this.cancelInDb(session.gameId);
      this.logger.log(
        `Room ${room.code}: deleted, game ${session.gameId} stopped`,
      );
      return;
    }
    if (session.isFinished) return;
    this.emitToRoom(room.code, 'player:forfeit', { ts: Date.now(), userId });
    session.forfeit(userId); // peut terminer la partie (dernier joueur)
  }

  private snapshotFor(userId: number, room: RoomState): GameSnapshot | null {
    return this.sessions.get(room.code)?.snapshot(userId) ?? null;
  }

  // fin de partie : enregistrement en base, le salon passe en FINISHED et
  // les joueurs y restent (podium, rematch)
  private handleFinished(code: string, result: SessionResult): void {
    this.results
      .save(result)
      .catch((error: unknown) =>
        this.logger.error(
          `Could not save game ${result.gameId}`,
          error instanceof Error ? error.stack : String(error),
        ),
      );
    this.logger.log(
      `Room ${code}: game ${result.gameId} over (winner: ${result.winnerId ?? 'draw'})`,
    );
    const room = this.rooms.finish(code);
    if (room) this.events.emitRoomState(room);
  }

  private cancelInDb(gameId: number): Promise<void> {
    return this.results
      .cancel(gameId)
      .catch((error: unknown) =>
        this.logger.error(`Could not cancel game ${gameId}`, String(error)),
      );
  }

  // lancement raté : retour au LOBBY, tout le monde « non prêt »
  private reopen(code: string): void {
    const room = this.rooms.reopen(code);
    if (!room) return;
    this.events.emitRoomState(room);
    if (room.isPublic) this.events.emitLobbyRooms();
  }
}
