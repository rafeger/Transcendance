// Demandes d'amis simultanées sur une vraie base Postgres (test de charge) :
// demandes croisées A→B / B→A, même demande envoyée plusieurs fois,
// acceptation contre annulation, double acceptation, double retrait.
// Crée ses propres comptes et les supprime à la fin.
//
// Nom en .e2e-spec.ts : pas lancé par `npm test` (il lui faut une base).
// À lancer avec la base de dev démarrée (make dev) :
//   docker compose -f dev/compose.yml -p transcendance_dev exec backend npm run test:e2e -- friends
import 'reflect-metadata';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { EventsGateway } from '../events/events.gateway.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FriendsService } from './friends.service.js';

const url = process.env.DATABASE_URL;
const PAIRS = 10;
const run = `tfr-${Date.now()}`;

describe.skipIf(!url)('FriendsService sur Postgres (test de charge)', () => {
  let prisma: PrismaService;
  let service: FriendsService;
  const notified: string[] = [];
  const userIds: number[] = [];

  beforeAll(async () => {
    prisma = new PrismaService({
      getOrThrow: () => url,
    } as unknown as ConfigService);
    await prisma.$connect();
    const events = {
      emitToUser: (userId: number, event: string) =>
        notified.push(`${event}:${userId}`),
      bindFriendship: () => undefined, // présence en ligne : hors sujet ici
      unbindFriendship: () => undefined,
    } as unknown as EventsGateway;
    service = new FriendsService(prisma, events);
    for (let i = 0; i < PAIRS * 2; i++) {
      const user = await prisma.user.create({
        data: { userName: `${run}-${i}`, email: `${run}-${i}@test.local` },
      });
      userIds.push(user.id);
    }
  });

  beforeEach(async () => {
    notified.length = 0;
    await prisma.friendship.deleteMany({
      where: { userId: { in: userIds } },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  // paire k : joueurs 2k et 2k+1
  const pairs = Array.from({ length: PAIRS }, (_, k) => k);
  const a = (k: number) => userIds[2 * k];
  const b = (k: number) => userIds[2 * k + 1];

  const rowsOf = (k: number) =>
    prisma.friendship.findMany({
      where: {
        OR: [
          { userId: a(k), friendId: b(k) },
          { userId: b(k), friendId: a(k) },
        ],
      },
    });

  it('10 paires de demandes croisées A→B et B→A : une seule ligne par paire', async () => {
    const results = await Promise.allSettled(
      pairs.flatMap((k) => [
        service.sendRequest(a(k), b(k)),
        service.sendRequest(b(k), a(k)),
      ]),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(PAIRS);
    for (const r of results) {
      if (r.status === 'rejected') {
        expect(r.reason).toBeInstanceOf(ConflictException);
      }
    }
    for (const k of pairs) expect(await rowsOf(k)).toHaveLength(1);
    expect(notified).toHaveLength(PAIRS);
  });

  it('même demande envoyée 5 fois en même temps : 1 créée, 4 en 409', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => service.sendRequest(a(0), b(0))),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      results.filter(
        (r) => r.status === 'rejected' && r.reason instanceof ConflictException,
      ),
    ).toHaveLength(4);
    expect(await rowsOf(0)).toHaveLength(1);
  });

  it('acceptation contre annulation : un seul gagnant, état final cohérent', async () => {
    const requests = await Promise.all(
      pairs.map((k) => service.sendRequest(a(k), b(k))),
    );
    const outcomes = await Promise.all(
      pairs.map((k) =>
        Promise.allSettled([
          service.acceptRequest(b(k), requests[k].id),
          service.cancelRequest(a(k), requests[k].id),
        ]),
      ),
    );
    for (const k of pairs) {
      const [accept, cancel] = outcomes[k];
      const rows = await rowsOf(k);
      if (accept.status === 'fulfilled') {
        expect(cancel.status).toBe('rejected');
        expect(rows.map((r) => r.status)).toEqual(['ACCEPTED']);
      } else {
        expect(accept.reason).toBeInstanceOf(NotFoundException);
        expect(cancel.status).toBe('fulfilled');
        expect(rows).toHaveLength(0);
      }
    }
  });

  it('double acceptation puis double retrait : une seule réussite à chaque fois', async () => {
    const requests = await Promise.all(
      pairs.map((k) => service.sendRequest(a(k), b(k))),
    );
    notified.length = 0;
    const accepts = await Promise.all(
      pairs.map((k) =>
        Promise.allSettled([
          service.acceptRequest(b(k), requests[k].id),
          service.acceptRequest(b(k), requests[k].id),
        ]),
      ),
    );
    for (const [first, second] of accepts) {
      expect([first.status, second.status].sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      const failed = first.status === 'rejected' ? first : second;
      expect((failed as PromiseRejectedResult).reason).toBeInstanceOf(
        BadRequestException,
      );
    }
    expect(notified).toHaveLength(PAIRS); // une notification par paire

    const removes = await Promise.all(
      pairs.map((k) =>
        Promise.allSettled([
          service.removeFriend(a(k), b(k)),
          service.removeFriend(b(k), a(k)),
        ]),
      ),
    );
    for (const [first, second] of removes) {
      expect([first.status, second.status].sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      const failed = first.status === 'rejected' ? first : second;
      expect((failed as PromiseRejectedResult).reason).toBeInstanceOf(
        NotFoundException,
      );
    }
    for (const k of pairs) expect(await rowsOf(k)).toHaveLength(0);
  });
});
