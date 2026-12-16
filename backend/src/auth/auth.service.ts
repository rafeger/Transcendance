import {
  ConflictException,
  ForbiddenException,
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
import { JwtPayload } from './jwt-auth.guard.js';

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
    if (user.twoFactorEnabled) {
      const intermediateToken = await this.jwt.signAsync(
        { sub: user.id, twofa: 'pending' }, // marque distinctive
        { expiresIn: '5m' }, // court
      );
      return { twofaRequired: true as const, intermediateToken };
    }
    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return { twofaRequired: false as const, accessToken };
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
        twoFactorEnabled: true,
        passHash: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    const { passHash, ...rest } = user;
    return { ...withAvatarUrl(rest), hasPassword: passHash !== null };
  }

  /**
   * « Qui est connecté ? » : l'utilisateur de la session, ou null s'il n'y en a pas.
   * Mêmes vérifications que JwtAuthGuard, mais sans exception : ne pas être connecté
   * est une réponse normale ici, pas une erreur.
   */
  async sessionUser(token: string | undefined) {
    if (!token) return null; // pas de cookie
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token); // signature + expiration
    } catch {
      return null; // token falsifié ou expiré
    }
    if (payload.twofa === 'pending') return null; // mot de passe OK, code 2FA pas encore validé
    try {
      return await this.me(payload.sub);
    } catch (error) {
      if (error instanceof UnauthorizedException) return null; // compte supprimé entre-temps
      throw error; // autre erreur (BDD…) : on ne la déguise pas en « pas connecté »
    }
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
        throw new ConflictException(
          'An account already uses this email: sign in with your password',
        );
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
    if (user.twoFactorEnabled)
      throw new UnauthorizedException(
        '2FA account: sign in with your password',
      );
    return this.jwt.signAsync({ sub: user.id });
  }

  async enable2FA(userId: number): Promise<{ otpauthUrl: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, twoFactorEnabled: true, passHash: true },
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
    if (!user.passHash)
      throw new ForbiddenException(
        '2FA is only available for email/password accounts',
      );
    if (!secret.otpauth_url)
      throw new Error('speakeasy did not return on otpauth_url');
    return { otpauthUrl: secret.otpauth_url }; // le front en fait le QR
  }

  async disable2FA(
    userId: number,
    password: string,
    code: string,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true, passHash: true },
    });
    if (!user) throw new UnauthorizedException();
    if (!user.twoFactorEnabled)
      throw new ConflictException('2FA is not enabled');

    // 1) ré-auth : mot de passe
    if (!user.passHash) throw new UnauthorizedException();
    if (!(await argon2.verify(user.passHash, password))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    // 2) ré-auth : code TOTP (déchiffre + vérifie en interne)
    const { verified } = await this.validate2FAToken(userId, code);
    if (!verified) throw new UnauthorizedException('Invalid code');

    // 3) désactiver proprement : effacer le secret + couper enabled + supprimer les codes (atomique)
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: false, twoFactorSecret: null },
      }),
      this.prisma.recoveryCode.deleteMany({ where: { userId } }),
    ]);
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

  async loginSecondStep(pendingToken: string, code: string): Promise<string> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(pendingToken); // signature + expiration
    } catch {
      throw new UnauthorizedException('Invalid or expired 2FA token');
    }
    if (payload.twofa !== 'pending') throw new UnauthorizedException(); // doit être un token d'étape 2
    const { verified } = await this.validate2FAToken(payload.sub, code);
    if (!verified) throw new UnauthorizedException('Invalid code');
    return this.jwt.signAsync({ sub: payload.sub }); // vraie session — SANS le claim twofa
  }
}
