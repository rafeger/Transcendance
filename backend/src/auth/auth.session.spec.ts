import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TwoFactorCrypto } from './twofa-crypto.js';

// sessionUser : « qui est connecté ? » ne lève jamais 401, mais garde les
// mêmes refus que JwtAuthGuard (token absent, faux, expiré, 2FA en attente).
describe('AuthService.sessionUser', () => {
  const SECRET = 'test-secret';
  const jwt = new JwtService({ secret: SECRET });
  const dbUser = {
    id: 1,
    email: 'alice@example.com',
    userName: 'alice',
    createdAt: new Date('2026-01-01'),
    avatarUrl: null,
    twoFactorEnabled: false,
    passHash: 'hash',
  };
  const prisma = { user: { findUnique: vi.fn() } };
  let service: AuthService;

  beforeEach(async () => {
    prisma.user.findUnique.mockReset();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: {} },
        { provide: TwoFactorCrypto, useValue: {} },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  it('renvoie null sans cookie', async () => {
    expect(await service.sessionUser(undefined)).toBeNull();
  });

  it('renvoie null pour un token signé avec un autre secret', async () => {
    const forged = await new JwtService({ secret: 'autre' }).signAsync({ sub: 1 });
    expect(await service.sessionUser(forged)).toBeNull();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('renvoie null pour un token expiré', async () => {
    const expired = await jwt.signAsync({ sub: 1 }, { expiresIn: -10 });
    expect(await service.sessionUser(expired)).toBeNull();
  });

  it("renvoie null si le 2FA n'est pas encore validé", async () => {
    const pending = await jwt.signAsync({ sub: 1, twofa: 'pending' });
    expect(await service.sessionUser(pending)).toBeNull();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('renvoie null si le compte a été supprimé', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    const token = await jwt.signAsync({ sub: 1 });
    expect(await service.sessionUser(token)).toBeNull();
  });

  it("renvoie l'utilisateur (sans passHash) pour une session valide", async () => {
    prisma.user.findUnique.mockResolvedValue(dbUser);
    const token = await jwt.signAsync({ sub: 1 });
    const user = await service.sessionUser(token);
    expect(user).toMatchObject({ id: 1, userName: 'alice', hasPassword: true });
    expect(user).not.toHaveProperty('passHash');
  });

  it('laisse passer une vraie erreur de base de données', async () => {
    prisma.user.findUnique.mockRejectedValue(new Error('DB down'));
    const token = await jwt.signAsync({ sub: 1 });
    await expect(service.sessionUser(token)).rejects.toThrow('DB down');
  });
});
