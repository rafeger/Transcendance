import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RoomState, TournamentMatch } from './protocol.js';

@Injectable()
export class TournamentService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TournamentService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.cancelStale();
  }

  async create(room: RoomState): Promise<number> {
    const tournament = await this.prisma.tournament.create({
      data: {
        name: room.name,
        roomCode: room.code,
        status: 'IN_PROGRESS',
        host: { connect: { id: room.hostId } },
        players: { connect: room.players.map((p) => ({ id: p.userId })) },
      },
      select: { id: true },
    });
    this.logger.log(
      `Tournament ${tournament.id} started in room ${room.code} (${room.players.length} players)`,
    );
    return tournament.id;
  }

  async linkGame(
    gameId: number,
    tournamentId: number,
    match: Pick<TournamentMatch, 'round' | 'position'>,
  ): Promise<void> {
    await this.prisma.game.update({
      where: { id: gameId },
      data: {
        tournamentId,
        round: match.round,
        position: match.position,
      },
    });
  }

  async finish(tournamentId: number, winnerId: number): Promise<boolean> {
    const { count } = await this.prisma.tournament.updateMany({
      where: { id: tournamentId, status: 'IN_PROGRESS' },
      data: { status: 'FINISHED', winnerId },
    });
    if (count === 0) {
      this.logger.warn(
        `Tournament ${tournamentId} not in progress, finish ignored`,
      );
      return false;
    }
    this.logger.log(`Tournament ${tournamentId} won by user=${winnerId}`);
    return true;
  }


  async cancel(tournamentId: number): Promise<boolean> {
    const { count } = await this.prisma.tournament.updateMany({
      where: { id: tournamentId, status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED' },
    });
    if (count === 0) return false;
    this.logger.log(`Tournament ${tournamentId} cancelled`);
    return true;
  }

  async cancelStale(): Promise<number> {
    const { count } = await this.prisma.tournament.updateMany({
      where: { status: 'IN_PROGRESS' },
      data: { status: 'CANCELLED' },
    });
    if (count > 0) this.logger.warn(`${count} stale tournament(s) cancelled`);
    return count;
  }
}