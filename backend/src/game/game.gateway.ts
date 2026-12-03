// Gateway du jeu (GAME_SPEC v2, §2.3 à §2.5) : lance une partie dans un
// salon, relaie les réponses au moteur et diffuse ses messages au salon.
//
// Elle partage le serveur socket.io (et donc l'authentification au
// handshake) avec EventsGateway : un socket est déjà authentifié ici.

import { Logger, OnModuleDestroy, UseFilters, UsePipes } from '@nestjs/common';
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
import { AnswerDto } from './game.dto.js';
import { GameSetupService } from './game-setup.service.js';
import {
  GameSession,
  type SessionEmit,
  type SessionResult,
} from './game-session.js';
import type { Ack } from './protocol.js';

@WebSocketGateway(GATEWAY_OPTIONS)
@UsePipes(createWsValidationPipe())
@UseFilters(new WsAckExceptionFilter())
export class GameGateway implements OnModuleDestroy {
  private readonly logger = new Logger(GameGateway.name);

  // code du salon -> partie en cours
  private readonly sessions = new Map<string, GameSession>();

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly rooms: RoomsService,
    private readonly registry: SocketRegistryService,
    private readonly events: EventsGateway,
    private readonly setup: GameSetupService,
  ) {}

  /**
   * room:start — hôte, au moins 2 joueurs, tous prêts.
   * Le salon est verrouillé (PLAYING) AVANT les accès à la base : pendant la
   * préparation, personne ne peut rejoindre ni changer son statut.
   */
  @SubscribeMessage('room:start')
  async handleStart(@ConnectedSocket() client: Socket): Promise<Ack> {
    const userId = userIdOf(client);
    // RoomError (NOT_HOST, NOT_ENOUGH_PLAYERS…) → accusé via le filtre
    const locked = this.rooms.start(userId);
    const code = locked.code;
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

  onModuleDestroy(): void {
    for (const session of this.sessions.values()) session.dispose();
    this.sessions.clear();
  }

  // -------------------------------------------------------------------------

  private sessionOf(userId: number): GameSession | undefined {
    const room = this.rooms.getRoomOf(userId);
    return room ? this.sessions.get(room.code) : undefined;
  }

  // fin de partie : le salon passe en FINISHED, les joueurs y restent
  // (l'enregistrement en base arrive au commit 14)
  private handleFinished(code: string, result: SessionResult): void {
    this.sessions.delete(code);
    this.logger.log(
      `Room ${code}: game ${result.gameId} over (winner: ${result.winnerId ?? 'draw'})`,
    );
    const room = this.rooms.finish(code);
    if (room) this.events.emitRoomState(room);
  }

  // lancement raté : retour au LOBBY, tout le monde « non prêt »
  private reopen(code: string): void {
    const room = this.rooms.reopen(code);
    if (!room) return;
    this.events.emitRoomState(room);
    if (room.isPublic) this.events.emitLobbyRooms();
  }
}
