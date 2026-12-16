import { ConflictException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

// updateMe : l'email modifié depuis le profil suit la même forme qu'à
// l'inscription (minuscules), sinon le compte ne peut plus se connecter.
describe('UsersService.updateMe (email)', () => {
  const saved = {
    id: 1,
    userName: 'Alice',
    bio: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    avatarUrl: null,
    totalScore: 0,
    gamesPlayed: 0,
    email: 'alice@new.test',
  };

  function setup(owner: { id: number } | null = null) {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(owner),
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue(saved),
      },
    };
    return {
      prisma,
      service: new UsersService(prisma as unknown as PrismaService),
    };
  }

  it('enregistre l’email en minuscules, sans espaces', async () => {
    const { prisma, service } = setup();

    await service.updateMe(1, { email: ' Alice@New.TEST ' });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'alice@new.test' },
      select: { id: true },
    });
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { email: 'alice@new.test' } }),
    );
  });

  it('refuse l’email d’un autre compte, même écrit avec d’autres majuscules', async () => {
    const { prisma, service } = setup({ id: 2 });

    await expect(
      service.updateMe(1, { email: 'BOB@example.com' }),
    ).rejects.toThrow(new ConflictException('This email is already used'));
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('garder son propre email n’est pas un conflit', async () => {
    const { prisma, service } = setup({ id: 1 });

    await service.updateMe(1, { email: 'alice@new.test' });

    expect(prisma.user.update).toHaveBeenCalled();
  });

  it('pris entre la vérification et l’écriture (P2002) : 409', async () => {
    const { prisma, service } = setup();
    prisma.user.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.updateMe(1, { email: 'x@y.test' })).rejects.toThrow(
      ConflictException,
    );
  });
});
