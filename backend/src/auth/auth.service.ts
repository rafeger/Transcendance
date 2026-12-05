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

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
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

  async loginWith42(code: string) {
    const clientId = this.config.getOrThrow('OAUTH_CLIENT_ID');
    const clientSecret = this.config.getOrThrow('OAUTH_CLIENT_SECRET');
    const redirectUri = this.config.getOrThrow('OAUTH_REDIRECT_URI');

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
}
