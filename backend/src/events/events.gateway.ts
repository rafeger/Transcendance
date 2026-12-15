import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { UsePipes, UseFilters, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SocketRegistryService } from './socket-registry.services.js';
import { ChatMessageDto } from './chat-message.dto.js';
import {
  GATEWAY_OPTIONS,
  createWsValidationPipe,
  roomChannel,
} from './gateway-options.js';
import {
  WS_UNAUTHORIZED,
  profileOf,
  socketAuthMiddleware,
  userIdOf,
} from './socket-auth.js';
import { RoomsService, RoomError } from './rooms.service.js';
import {
  CreateRoomDto,
  JoinRoomDto,
  ReadyDto,
  RoomSettingsDto,
} from './rooms.dto.js';
import { WsAckExceptionFilter } from './ws-ack-exception.filter.js';
import {
  DEFAULT_ROOM_HOOKS,
  type RoomLifecycleHooks,
} from './room-lifecycle.js';
import { UsersService } from '../users/users.service.js';
import { withAvatarUrl } from '../users/avatar.utils.js';
import { QuestionsService } from '../questions/questions.service.js';
import { toDbDifficulty } from '../game/game-setup.service.js';
import {
  type Ack,
  type PlayerProfile,
  type RoomState,
} from '../game/protocol.js';
import { SkipThrottle } from '@nestjs/throttler';
import { PresenceService } from './presence.service.js';
import { randomUUID } from 'node:crypto';
const LOBBY_CHANNEL = 'lobby';
// closed tab grace period - if we are triying to reconnect
const _LEAVE_GRACE_MS = 30_000;
type Timer = ReturnType<typeof setTimeout>;

@SkipThrottle()
@WebSocketGateway(GATEWAY_OPTIONS)
@UsePipes(createWsValidationPipe())
// errors (invalid payload, RoomError...) come back in the ack: { ok: false, code }
@UseFilters(new WsAckExceptionFilter())
export class EventsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(EventsGateway.name);

  // userId >> the timer that will remove them from their room
  private readonly leaveTimers = new Map<number, Timer>();

  // filled by GameGateway at startup (see room-lifecycle.ts)
  private hooks: RoomLifecycleHooks = DEFAULT_ROOM_HOOKS;

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly registry: SocketRegistryService,
    private readonly rooms: RoomsService,
    private readonly users: UsersService,
    private readonly questions: QuestionsService,
    private readonly presence: PresenceService,
  ) {}

  // Appelé une fois au démarrage. Deux middlewares, exécutés dans l'ordre
  // pendant le handshake, AVANT handleConnection :
  //   1. le JWT du cookie est vérifié  -> socket.data.userId
  //   2. le profil est chargé en base  -> socket.data.profile
  // Un refus envoie `connect_error` (message UNAUTHORIZED) au front.
  // Ils valent pour tout le namespace par défaut, donc aussi pour les futures
  // gateways qui l'utilisent : elles ne doivent pas en ajouter d'autres.
  afterInit(server: Server): void {
    this.presence.setServer(server);
    server.use(
      socketAuthMiddleware(this.jwtService, (socketId, reason) =>
        this.logger.warn(`Connection refused (${reason}) : ${socketId}`),
      ),
    );
    server.use((socket, next) => {
      const userId = userIdOf(socket);
      // the profile is loaded here and not in room:join because reading the
      // database requires an await: inside join, it would break the last
      // seat rule. RoomsService gets it ready-made.
      this.loadProfile(userId).then(
        (profile) => {
          socket.data.profile = profile;
          next();
        },
        () => {
          this.logger.warn(`Connection refused (user ${userId} not found)`);
          next(new Error(WS_UNAUTHORIZED));
        },
      );
    });
  }

  /** GameGateway s'enregistre ici au démarrage (forfaits, délai en partie…). */
  setLifecycleHooks(hooks: RoomLifecycleHooks): void {
    this.hooks = hooks;
  }

  // Les middlewares ont validé le JWT et chargé le profil : ici le socket
  // est forcément authentifié.
  async handleConnection(client: Socket): Promise<void> {
    const userId = userIdOf(client);

    this.registry.add(userId, client);
    void client.join(LOBBY_CHANNEL);
    // came back in time
    this.cancelLeaveTimer(userId);

    // already in a room (a second tab, or a refresh) - all sockets must GET IT
    const current = this.rooms.getRoomOf(userId);
    if (current) {
      void client.join(roomChannel(current.code));
      // first tab back: the others see them connected again
      const room = this.rooms.setConnected(userId, true);
      if (room) {
        this.emitRoomState(room);
        this.hooks.presenceChanged(userId, room, true);
      }
    }

    const friendStatuses = await this.presence.onSocketConnected(userId, client);
    if (!client.connected) return;

    this.logger.log(
      `Connected : user=${userId} socket=${client.id} (${this.registry.count(userId)} socket(s))`,
    );
    // the front waits for this to ask session:sync (lobby list + my room)
    client.emit('session:ready', { userId, friendStatuses });
  }

  handleDisconnect(client: Socket): void {
    const userId: unknown = client.data?.userId;
    if (typeof userId !== 'number') return; // refusé par un middleware

    this.registry.remove(userId, client);
    this.logger.log(
      `Disconnected : user=${userId} socket=${client.id} (${this.registry.count(userId)} socket(s) left)`,
    );
    if (this.registry.count(userId) > 0) return; // another tab is still open

    this.presence.onSocketDisconnected(userId);

    const room = this.rooms.setConnected(userId, false);
    if (room) {
      this.emitRoomState(room);
      this.hooks.presenceChanged(userId, room, false);
      // 5 s in the lobby, 15 s during a game (then forfeit)
      this.startLeaveTimer(userId, this.hooks.graceMs(room));
    }
  }

  @SubscribeMessage('chatMessage')
  handleChatMessage(
    @MessageBody() dto: ChatMessageDto,
    @ConnectedSocket() client: Socket,
  ): void {
    type ChatMessage = { id: string; roomCode: string; from: number; author: string; content: string; at: string };
    const userId = userIdOf(client); // identité = socket, JAMAIS le message
    const room = this.rooms.getRoomOf(userId); // doit être DANS un salon
    if (!room) return; // pas dans un salon → on ignore
    const profile = client.data.profile; // { userId, displayName, avatarUrl } (déjà posé)
    const message: ChatMessage = {
      id: randomUUID(),
      roomCode: room.code,
      from: userId,
      author: profile?.displayName ?? '???',
      content: dto.content,
      at: new Date().toISOString(),
    };
    this.server.to(roomChannel(room.code)).emit('chatMessage', message); // AU SALON, pas global
  }

  //     ROOMS:
  // each handler -- function but called for you when something happens
  // RoomsService (the rules) --> tell the room's players changes (room:state)
  // -> answer the browser that asked (the ack).

  // read all pub rooms + user current one
  @SubscribeMessage('session:sync') // label
  async handleSessionSync(@ConnectedSocket() client: Socket) {
    // handler - the function that runs
    const userId = userIdOf(client);
    const friendsStatuses = await this.presence.onSocketConnected(userId, client);
    
    return this.answer(() => {
      const currentRoom = this.rooms.getRoomOf(userId);
      return {
        rooms: this.rooms.listPublic(),
        currentRoom,
        // game in progress or just finished: lets a refreshed tab redraw it
        currentGame: currentRoom
          ? this.hooks.gameSnapshot(userId, currentRoom)
          : null,
        friendsStatuses,
      };
    });
  }

  @SubscribeMessage('room:create')
  async handleCreateRoom(
    @MessageBody() dto: CreateRoomDto,
    // puts the message's content here
    @ConnectedSocket() client: Socket,
    // put the socket that sent it
  ): Promise<Ack<{ room: RoomState }>> {
    const profile = profileOf(client);
    // settings chosen in the creation form: same check as room:settings,
    // before the room exists (nothing is created if they are refused)
    if (dto.settings) {
      const available = await this.questions.countAvailable(
        dto.settings.category,
        toDbDifficulty(dto.settings.difficulty),
      );
      if (available < dto.settings.questionCount) {
        return { ok: false, code: 'QUESTIONS_UNAVAILABLE', available };
      }
    }
    return this.answer(() => {
      const room = this.rooms.create(profile, dto);
      this.joinChannel(profile.userId, room.code);
      this.emitRoomState(room);
      if (room.isPublic) this.emitLobbyRooms(); // a new room in the list
      return { room };
    });
  }

  @SubscribeMessage('room:join')
  handleJoinRoom(
    @MessageBody() dto: JoinRoomDto,
    @ConnectedSocket() client: Socket,
  ): Ack<{ room: RoomState }> {
    const profile = profileOf(client);
    return this.answer(() => {
      const room = this.rooms.join(profile, dto.roomCode);
      this.joinChannel(profile.userId, room.code);
      this.emitRoomState(room);
      if (room.isPublic) this.emitLobbyRooms(); // player count changed
      return { room };
    });
  }

  @SubscribeMessage('room:leave')
  handleLeaveRoom(@ConnectedSocket() client: Socket): Ack {
    const userId = userIdOf(client);
    return this.answer(() => {
      this.removeFromRoom(userId);
      return {};
    });
  }

  @SubscribeMessage('room:ready')
  async handleReady(
    @MessageBody() dto: ReadyDto,
    @ConnectedSocket() client: Socket,
  ): Promise<Ack> {
    const userId = userIdOf(client);
    const wasLobby = this.rooms.getRoomOf(userId)?.state === 'LOBBY';
    const room = this.rooms.setReady(userId, dto.ready);
    this.emitRoomState(room);

    if (wasLobby && room.state === 'PLAYING' && this.hooks.onAllReady) {
      this.presence.broadcastRoomPlayers(room.players.map((p) => p.userId));
      return await this.hooks.onAllReady(room.code);
    }
    return { ok: true };
  }

  @SubscribeMessage('profile:updated')
  async handleProfileUpdated(@ConnectedSocket() client: Socket): Promise<void> {
    const userId: number | undefined = client.data?.userId;
    if (!userId) return;

    const user = withAvatarUrl(await this.users.getMe(userId));
    const profile: PlayerProfile = {
      userId,
      displayName: user.userName,
      avatarUrl: user.avatarUrl,
    };

    for (const s of this.registry.getSockets(userId)) {
      s.data.profile = profile;
    }

    const updatedRoom = this.rooms.updatePlayerProfile(userId, profile);
    if (updatedRoom) {
      this.emitRoomState(updatedRoom);
      if (updatedRoom.isPublic && updatedRoom.hostId === userId) {
        this.emitLobbyRooms();
      }
    }
  }

  // host only, in the LOBBY; everyone goes back to "not ready".
  // Refused right away if there are not enough questions for these settings
  // (6 category / difficulty pairs out of 72 have fewer than 15).
  @SubscribeMessage('room:settings')
  async handleSettings(
    @MessageBody() dto: RoomSettingsDto,
    @ConnectedSocket() client: Socket,
  ): Promise<Ack> {
    const userId = userIdOf(client);
    // NOT_HOST / INVALID_STATE before any database query
    // (a RoomError thrown here comes back in the ack, see WsAckExceptionFilter)
    this.rooms.assertCanEditSettings(userId);

    const available = await this.questions.countAvailable(
      dto.category,
      toDbDifficulty(dto.difficulty),
    );
    if (available < dto.questionCount) {
      return { ok: false, code: 'QUESTIONS_UNAVAILABLE', available };
    }
    // checked again: the room may have changed during the await
    const room = this.rooms.updateSettings(userId, {
      questionCount: dto.questionCount,
      category: dto.category,
      difficulty: dto.difficulty,
      secondsPerQuestion: dto.secondsPerQuestion,
    });
    this.emitRoomState(room);
    return { ok: true };
  }

  // name + avatar shown in the room (withAvatarUrl is already applied by getMe)
  private async loadProfile(userId: number): Promise<PlayerProfile> {
    const user = await this.users.getMe(userId);
    return {
      userId,
      displayName: user.userName,
      avatarUrl: user.avatarUrl,
    };
  }

  // you run 'action'; room-err (ex . ROOM_FULL) -> {ok: false, code}.
  private answer<T extends object>(action: () => T): Ack<T> {
    try {
      return { ok: true, ...action() };
    } catch (e) {
      if (e instanceof RoomError) return { ok: false, code: e.code };
      throw e;
    }
  }

  private startLeaveTimer(userId: number, delayMs: number): void {
    this.cancelLeaveTimer(userId);
    const timer = setTimeout(() => {
      this.leaveTimers.delete(userId);
      this.logger.log(`User=${userId} did not come back: leaving their room`);
      this.removeFromRoom(userId);
    }, delayMs);
    this.leaveTimers.set(userId, timer);
  }

  private cancelLeaveTimer(userId: number): void {
    const timer = this.leaveTimers.get(userId);
    if (timer) {
      clearTimeout(timer);
      this.leaveTimers.delete(userId);
    }
  }

  // everything "leaving a room" means (room:leave)
  private removeFromRoom(userId: number): void {
    const result = this.rooms.leave(userId);
    if (!result) return; // was in no room

    this.leaveChannel(userId, result.room.code);
    this.presence.broadcastStatus(userId);
    
    // during a game: forfeit (GameGateway)
    this.hooks.playerLeft(userId, result.room, result.deleted);
    // tell all the user's tabs, so they don't keep
    this.emitToUser(userId, 'room:closed', { code: result.room.code });
    // tell players restants (new host, one player fewer)
    if (!result.deleted) this.emitRoomState(result.room);
    // count, host name, or the room is gone from the list
    if (result.room.isPublic) this.emitLobbyRooms();
  }

  // send the full room to every socket of every player inside
  // (public: also used by GameGateway)
  emitRoomState(room: RoomState): void {
    this.server.to(roomChannel(room.code)).emit('room:state', room);
  }

  // sends whole list of lobbies (public: also used by GameGateway)
  emitLobbyRooms(): void {
    this.server.to(LOBBY_CHANNEL).emit('lobby:rooms', this.rooms.listPublic());
  }

  // all the user's sockets (everytabs), not just the one that sent the msg
  private joinChannel(userId: number, code: string): void {
    for (const socket of this.registry.getSockets(userId)) {
      void socket.join(roomChannel(code));
    }
  }

  private leaveChannel(userId: number, code: string): void {
    for (const socket of this.registry.getSockets(userId)) {
      void socket.leave(roomChannel(code));
    }
  }

  // sends message to all sockets of one
  //public emitToUser(userId: number, event: string, data: Record<string, any>): void {
  emitToUser(userId: number, event: string, data: object): void {
    for (const socket of this.registry.getSockets(userId)) {
      socket.emit(event, data);
    }
  }

  bindFriendship(userA: number, userB: number): void {
    this.presence.bindFriendship(userA, userB);
  }

  unbindFriendship(userA: number, userB: number): void {
    this.presence.unbindFriendship(userA, userB);
  }

  broadcastRoomPlayers(players: { userId: number }[]): void {
    this.presence.broadcastRoomPlayers(players.map((p) => p.userId));
  }

}
