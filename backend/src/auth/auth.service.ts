import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto, LoginDto } from './auth.dto.js';
import { withAvatarUrl } from '../users/avatar.utils.js';
import { ConfigService } from '@nestjs/config';
import * as speakeasy from 'speakeasy';
import { TwoFactorCrypto } from './twofa-crypto.js';
import { randomBytes } from 'node:crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly twofaCrypto: TwoFactorCrypto,
  ) {}
  private readonly dummyHash = argon2.hash(
    'fauxpassHash+pour+simuler_lememetempsdereponse',
    { type: argon2.argon2id },
  );

  async register(dto: RegisterDto) {
    const passHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    try {
      return await this.prisma.user.create({
        data: {
          email: dto.email.trim().toLowerCase(),
          userName: dto.userName,
          passHash,
        },
        select: { id: true, email: true, userName: true, createdAt: true },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException('Registration failed');
      }
      throw e;
    }
  }
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    const hash = user?.passHash ?? (await this.dummyHash);
    const isPasswordValid = await argon2.verify(hash, dto.password);
    if (!user || !isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.jwt.signAsync({ sub: user.id });
  }

  async me(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        userName: true,
        createdAt: true,
        avatarUrl: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    return withAvatarUrl(user);
  }

  async loginWith42(code: string, redirectUri: string) {
    const clientId = this.config.getOrThrow('OAUTH_CLIENT_ID');
    const clientSecret = this.config.getOrThrow('OAUTH_CLIENT_SECRET');

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    });
    const tokenRes = await fetch('https://api.intra.42.fr/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!tokenRes.ok) {
      throw new UnauthorizedException('Failed to obtain access token from 42');
    }
    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;
    const userResponse = await fetch('https://api.intra.42.fr/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userResponse.ok) {
      throw new UnauthorizedException('Failed to fetch user data from 42');
    }
    const me = await userResponse.json();
    const fortytwoId = me.id; // id 42, stable → clé de liaison
    let login = me.login; // pseudo 42
    const email = me.email;
    let user = await this.prisma.user.findUnique({
      where: { fortytwoId },
    });
    if (!user) {
      const byEmail = await this.prisma.user.findUnique({
        where: { email },
      });
      if (byEmail) {
        user = await this.prisma.user.update({
          where: { email },
          data: { fortytwoId },
        });
      } else {
        if (await this.prisma.user.findUnique({ where: { userName: login } })) {
          login = `${login}_${fortytwoId}`; // si le pseudo est déjà pris, on ajoute l'id 42 pour le rendre unique
        }
        user = await this.prisma.user.create({
          data: {
            fortytwoId,
            userName: login,
            email,
          },
        });
      }
    }
    return this.jwt.signAsync({ sub: user.id });
  }

  async enable2FA(userId: number): Promise<{ otpauthUrl: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, twoFactorEnabled: true },
    });
    if (!user) throw new UnauthorizedException();
    if (user.twoFactorEnabled)
      throw new ConflictException('2FA is already enabled');

    const secret = speakeasy.generateSecret({
      name: `Transcendance (${userId})`,
    });
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: this.twofaCrypto.encrypt(secret.base32) }, // CHIFFRÉ
    });
    if (!secret.otpauth_url)
        throw new Error('speakeasy did not return on otpauth_url');
    return { otpauthUrl: secret.otpauth_url }; // le front en fait le QR
  }

  async disable2FA(userId: number): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true },
    });
    if (!user) throw new UnauthorizedException();
    if (!user.twoFactorEnabled) {
      return { message: '2FA is already disabled' };
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: false, twoFactorSecret: null },
    });
    return { message: '2FA disabled successfully' };
  }

  async validate2FAToken(
    userId: number,
    token: string,
  ): Promise<{ verified: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorSecret: true }, 
    });
    if (!user?.twoFactorSecret) throw new UnauthorizedException(); // 2FA non configurée
    const secret = this.twofaCrypto.decrypt(user.twoFactorSecret); // déchiffre AVANT verify
    const verified = speakeasy.totp.verify({
      secret,
      token,
      encoding: 'base32',
      window: 1,
    });
    return { verified };
  }

  async confirm2FA(
    userId: number,
    token: string,
  ): Promise<{ recoveryCodes: string[] }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, twoFactorEnabled: true, twoFactorSecret: true },
    });
    if (!user) throw new UnauthorizedException();
    if (user.twoFactorEnabled)
      throw new ConflictException('2FA already enabled');
    if (!user.twoFactorSecret) throw new ConflictException('Start setup first'); // enable2FA pas appelé

    const secret = this.twofaCrypto.decrypt(user.twoFactorSecret); // déchiffre pour vérifier
    const ok = speakeasy.totp.verify({
      secret,
      token,
      encoding: 'base32',
      window: 1,
    });
    if (!ok) throw new UnauthorizedException('Invalid code');
    const recoveryCodes = Array.from({ length: 8 }, () =>
      randomBytes(5).toString('hex'),
    ); // 8 codes en clair
    const hashedRows = await Promise.all(
      recoveryCodes.map(async (c) => ({
        userId,
        codeHash: await argon2.hash(c, { type: argon2.argon2id }), // hachés (comme les mots de passe)
      })),
    );
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: true },
      }),
      this.prisma.recoveryCode.createMany({ data: hashedRows }),
    ]);
    return { recoveryCodes }; // ⚠️ montrés UNE SEULE fois, en clair, au user
  }
}
