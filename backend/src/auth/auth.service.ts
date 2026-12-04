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

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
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
  async 42(code: string, redirectUri: string, clientId: string, clientSecret: string) {
    const tokenResponse = await fetch('https://api.intra.42.fr/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
    if (!tokenResponse.ok) {
      throw new UnauthorizedException('Failed to obtain access token');
    }
    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;
    const userResponse = await fetch('https://api.intra.42.fr/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userResponse.ok) {
      throw new UnauthorizedException('Failed to obtain user info');
    }
    const userData = await userResponse.json();
    return userData;
  }
}
