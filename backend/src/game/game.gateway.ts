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
import { TournamentService } from './tournament.service.js';
import {
  buildBracket,
  championOf,
  markLive,
  nextMatchIndex,
  recordResult,
  recordTie,
  walkoverWinner,
} from './tournament-bracket.js';
import {
  GameSession,
  type SessionEmit,
  type SessionResult,
} from './game-session.js';
import type { PreparedGame } from './game-setup.service.js';
import {
  GAME_GRACE_MS,
  LOBBY_GRACE_MS,
  TOURNAMENT_PAUSE_MS,
  type Ack,
  type GameSnapshot,
  type PowerUse,
  type RoomState,
  type TournamentState,
  type YourTurnPayload,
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
  // code du salon -> pause avant le prochain duel du tournoi
  private readonly tournamentTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly rooms: RoomsService,
    private readonly registry: SocketRegistryService,
    private readonly events: EventsGateway,
    private readonly setup: GameSetupService,
    private readonly results: GameResultsService,
    private readonly tournaments: TournamentService,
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

  /**
   * room:start — hôte, au moins 2 joueurs, tous prêts.
   * Le salon est verrouillé (PLAYING) AVANT les accès à la base : pendant la
   * préparation, personne ne peut rejoindre ni changer son statut.
   */
  // @SubscribeMessage('room:start')
  // async handleStart(@ConnectedSocket() client: Socket): Promise<Ack> {
  async startRoom(code: string): Promise<Ack> {
    const locked = this.rooms.startByCode(code);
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

    // le salon a pu se vider pendant la préparation : la partie déjà créée
    // en base ne sera jamais jouée, elle passe en CANCELLED (sinon elle
    // resterait IN_PROGRESS jusqu'au prochain redémarrage du serveur)
    const room = this.rooms.getRoom(code);
    if (!room || room.state !== 'PLAYING' || room.players.length < 2) {
      this.reopen(code);
      await this.cancelInDb(prepared.gameId);
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS' };
    }

    this.startSession(
      room,
      prepared,
      room.players.map((p) => p.userId),
      (result) => this.handleFinished(code, result),
    );
    return { ok: true };
  }

  // a game in the room: its messages go to
  // the whole room, so the other players of a tournament watch the duel
  private startSession(
    room: RoomState,
    prepared: PreparedGame,
    players: number[],
    onFinished: (result: SessionResult) => void,
  ): void {
    const { code } = room;
    const emit: SessionEmit = (event, payload) => {
      this.server.to(roomChannel(code)).emit(event, payload);
    };
    this.sessions.get(code)?.dispose(); // previous duel
    const session = new GameSession({
      gameId: prepared.gameId,
      players,
      questions: prepared.questions,
      emit,
      isConnected: (id) => this.registry.isConnected(id),
      questionDurationMs: room.settings.secondsPerQuestion * 1000,
      onFinished,
    });
    this.sessions.set(code, session);
    this.logger.log(
      `Room ${code}: game ${prepared.gameId} started (${players.length} players, ${prepared.questions.length} questions)`,
    );
    session.start();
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
  async handleTournamentStart(@ConnectedSocket() client: Socket): Promise<Ack> {
    const room = this.rooms.startTournament(userIdOf(client)); // for the organisateur part that is in ticket
    this.events.emitRoomState(room);
    this.events.broadcastRoomPlayers(room.players);
    if (room.isPublic) this.events.emitLobbyRooms();

    let tournamentId: number;
    try {
      tournamentId = await this.tournaments.create(room);
    } catch (error) {
      this.reopen(room.code);
      throw error; // INTERNAL_ERROR
    }
    const bracket: TournamentState = {
      tournamentId,
      matches: buildBracket(room.players.map((p) => p.userId)),
      currentMatch: null,
      winnerId: null,
    };
    if (!this.updateTournament(room.code, bracket)) {
      void this.cancelTournamentInDb(tournamentId); // room deleted meanwhile
      return { ok: false, code: 'INVALID_STATE' };
    }
    return this.startNextMatch(room.code);
  }

  // next duel of the bracket
  private async startNextMatch(code: string): Promise<Ack> {
    const room = this.rooms.getRoom(code);
    const tournament = room?.tournament;
    if (!room || room.state !== 'PLAYING' || !tournament) {
      return { ok: false, code: 'INVALID_STATE' };
    }
    const index = nextMatchIndex(tournament.matches);
    if (index === null) return { ok: false, code: 'INVALID_STATE' };
    const playerIds = tournament.matches[index].playerIds as number[];

    const walkover = this.walkoverIn(room, playerIds);
    if (walkover !== null) {
      this.endMatch(code, index, walkover);
      return { ok: true };
    }

    let prepared: PreparedGame;
    try {
      prepared = await this.setup.prepare({
        ...room,
        players: room.players.filter((p) => playerIds.includes(p.userId)),
      });
    } catch (error) {
      this.cancelTournament(code, tournament.tournamentId);
      if (error instanceof NotEnoughQuestionsError) {
        return {
          ok: false,
          code: 'QUESTIONS_UNAVAILABLE',
          available: error.available,
        };
      }
      throw error;
    }

    const current = this.rooms.getRoom(code);
    if (!current?.tournament || current.state !== 'PLAYING') {
      void this.cancelInDb(prepared.gameId);
      return { ok: false, code: 'INVALID_STATE' };
    }
    const lateWalkover = this.walkoverIn(current, playerIds);
    if (lateWalkover !== null) {
      void this.cancelInDb(prepared.gameId);
      this.endMatch(code, index, lateWalkover);
      return { ok: true };
    }

    const match = current.tournament.matches[index];
    this.tournaments
      .linkGame(prepared.gameId, tournament.tournamentId, match)
      .catch((error: unknown) =>
        this.logger.error(
          `Could not link game ${prepared.gameId} to its tournament`,
          String(error),
        ),
      );
    this.updateTournament(code, {
      ...current.tournament,
      matches: markLive(current.tournament.matches, index, prepared.gameId),
      currentMatch: index,
    });
    this.notifyYourTurn(current.code, current.tournament, index);
    this.startSession(current, prepared, playerIds, (result) =>
      this.handleDuelOver(code, index, result),
    );
    return { ok: true };
  }

  private notifyYourTurn(
    code: string,
    tournament: TournamentState,
    index: number,
  ): void {
    const { round, position, playerIds } = tournament.matches[index];
    const lastRound = Math.max(...tournament.matches.map((m) => m.round));
    const [a, b] = playerIds as number[];
    for (const [me, opponent] of [
      [a, b],
      [b, a],
    ]) {
      const payload: YourTurnPayload = {
        ts: Date.now(),
        roomCode: code,
        round,
        position,
        lastRound,
        opponentId: opponent,
      };
      this.events.emitToUser(me, 'tournament:your-turn', payload);
    }
  }

  private walkoverIn(room: RoomState, playerIds: number[]): number | null {
    return walkoverWinner(playerIds, (id) =>
      room.players.some((p) => p.userId === id),
    );
  }


  private handleDuelOver(
    code: string,
    index: number,
    result: SessionResult,
  ): void {
    this.saveResult(code, result);
    this.logger.log(
      `Room ${code}: duel ${index} over (winner: ${result.winnerId ?? 'tie, replayed'})`,
    );
    if (result.winnerId !== null) {
      this.endMatch(code, index, result.winnerId);
      return;
    }
    const tournament = this.rooms.getRoom(code)?.tournament;
    if (!tournament) return;
    this.updateTournament(code, {
      ...tournament,
      matches: recordTie(tournament.matches, index),
      currentMatch: null,
    });
    this.scheduleNextMatch(code);
  }

  private endMatch(code: string, index: number, winnerId: number): void {
    const tournament = this.rooms.getRoom(code)?.tournament;
    if (!tournament) return;
    const matches = recordResult(tournament.matches, index, winnerId);
    const champion = championOf(matches);
    this.updateTournament(code, {
      ...tournament,
      matches,
      currentMatch: null,
      winnerId: champion,
    });
    if (champion === null) {
      this.scheduleNextMatch(code);
      return;
    }
    this.tournaments
      .finish(tournament.tournamentId, champion)
      .catch((error: unknown) =>
        this.logger.error(
          `Could not finish tournament ${tournament.tournamentId}`,
          String(error),
        ),
      );
    this.logger.log(`Room ${code}: tournament won by user=${champion}`);
    const room = this.rooms.finish(code);
    if (room) {
      this.events.emitRoomState(room);
      this.events.broadcastRoomPlayers(room.players);
    }
  }

  private scheduleNextMatch(code: string): void {
    this.clearTournamentTimer(code);
    const timer = setTimeout(() => {
      this.tournamentTimers.delete(code);
      this.startNextMatch(code)
        .then((ack) => {
          if (!ack.ok) this.logger.warn(`Room ${code}: next duel: ${ack.code}`);
        })
        .catch((error: unknown) =>
          this.logger.error(`Room ${code}: next duel failed`, String(error)),
        );
    }, TOURNAMENT_PAUSE_MS);
    this.tournamentTimers.set(code, timer);
  }

  private clearTournamentTimer(code: string): void {
    clearTimeout(this.tournamentTimers.get(code));
    this.tournamentTimers.delete(code);
  }

  private updateTournament(
    code: string,
    tournament: TournamentState,
  ): RoomState | null {
    const room = this.rooms.setTournament(code, tournament);
    if (!room) return null;
    this.events.emitRoomState(room);
    this.emitToRoom(code, 'tournament:state', {
      ...tournament,
      ts: Date.now(),
    });
    return room;
  }

  private cancelTournament(code: string, tournamentId: number): void {
    this.clearTournamentTimer(code);
    void this.cancelTournamentInDb(tournamentId);
    this.reopen(code); // also clears room.tournament
  }

  private cancelTournamentInDb(tournamentId: number): Promise<void> {
    return this.tournaments
      .cancel(tournamentId)
      .then(() => undefined)
      .catch((error: unknown) =>
        this.logger.error(
          `Could not cancel tournament ${tournamentId}`,
          String(error),
        ),
      );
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
    for (const timer of this.tournamentTimers.values()) clearTimeout(timer);
    this.tournamentTimers.clear();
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
    if (roomDeleted && room.tournament && room.tournament.winnerId === null) {
      this.clearTournamentTimer(room.code);
      void this.cancelTournamentInDb(room.tournament.tournamentId);
    }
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
  // les joueurs y restent (podium, rematch). XP et succès arrivent juste
  // après game:over, une fois la transaction validée (game:rewards).
  private handleFinished(code: string, result: SessionResult): void {
    this.saveResult(code, result);
    this.logger.log(
      `Room ${code}: game ${result.gameId} over (winner: ${result.winnerId ?? 'draw'})`,
    );
    const room = this.rooms.finish(code);
    if (room) {
      this.events.emitRoomState(room);
      this.events.broadcastRoomPlayers(room.players);
    }
  }

  private saveResult(code: string, result: SessionResult): void {
      this.results
      .save(result)
      .then((rewards) => {
        if (!rewards) return; // déjà enregistrée : rien de neuf à annoncer
        this.emitToRoom(code, 'game:rewards', {
          ts: Date.now(),
          gameId: result.gameId,
          rewards,
        });
      })
      .catch((error: unknown) =>
        this.logger.error(
          `Could not save game ${result.gameId}`,
          error instanceof Error ? error.stack : String(error),
        ),
      );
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
    this.events.broadcastRoomPlayers(room.players);
    if (room.isPublic) this.events.emitLobbyRooms();
  }
}
