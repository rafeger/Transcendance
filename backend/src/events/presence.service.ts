import { Injectable } from '@nestjs/common';
import type { Server, Socket } from 'socket.io';
import { SocketRegistryService } from './socket-registry.services.js';
import { RoomsService } from './rooms.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type UserStatus = 'online' | 'in_game' | 'offline';
export const presenceChannel = (userId: number) => `presence:${userId}`;

@Injectable()
export class PresenceService {
    private server?: Server;

    constructor(
        private readonly registry: SocketRegistryService,
        private readonly rooms: RoomsService,
        private readonly prisma: PrismaService,
    ) {}

    setServer(server: Server): void {
        this.server = server;
    }

    getStatus(userId: number): UserStatus {
        if (!this.registry.isConnected(userId)) return 'offline';
        const room = this.rooms.getRoomOf(userId);
        if (room && room.state === 'PLAYING') return 'in_game';
        return 'online';
    }

    broadcastStatus(userId: number): void {
        if (!this.server) return;
        this.server.to(presenceChannel(userId)).emit('friend:status', {
            userId,
            status: this.getStatus(userId),
        });
    }

    broadcastRoomPlayers(userIds: number[]): void {
        for (const id of userIds) {
            this.broadcastStatus(id);
        }
    }

    async onSocketConnected(userId: number, client: Socket): Promise<Record<number, UserStatus>> {
        if (this.registry.count(userId) === 1) {
            this.broadcastStatus(userId);
        }
        
        const friendships = await this.prisma.friendship.findMany({
            where: {
                status: 'ACCEPTED',
                OR: [{ userId }, { friendId: userId }],
            },
            select: { userId: true, friendId: true },
        });

        const statuses: Record<number, UserStatus> = {};
        for (const f of friendships) {
            const friendId = f.userId === userId ? f.friendId : f.userId;
            void client.join(presenceChannel(friendId));
            statuses[friendId] = this.getStatus(friendId);
        }
        return statuses;
    }

    onSocketDisconnected(userId: number): void {
        if (!this.registry.isConnected(userId)) {
            this.broadcastStatus(userId);
        }
    }

    bindFriendship(userA: number, userB: number): void {
        this.bindOneWay(userA, userB);
        this.bindOneWay(userB, userA);
    }

    unbindFriendship(userA: number, userB: number): void {
        this.unbindOneWay(userA, userB);
        this.unbindOneWay(userB, userA);
    }

    private bindOneWay(listenerId: number, targetId: number): void {
        const status = this.getStatus(targetId);
        for (const socket of this.registry.getSockets(listenerId)) {
            void socket.join(presenceChannel(targetId));
            socket.emit('friend:status', { userId: targetId, status });
        }
    }

    private unbindOneWay(listenerId: number, targetId: number): void {
        for (const socket of this.registry.getSockets(listenerId)) {
            void socket.leave(presenceChannel(targetId));
        }
    }
 }