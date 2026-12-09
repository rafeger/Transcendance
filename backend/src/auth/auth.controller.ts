import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express'; //type veut dire qu'on importe seulement le type, pour TypeScript. Le paquet @types/express est déjà dans tes devDependencies.
import { RegisterDto, LoginDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { Public } from './public.decorator.js';
import type { JwtPayload } from './jwt-auth.guard.js';
import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';


@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  @Public()
  register(@Body() body: RegisterDto) {
    return this.authService.register(body);
  }
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  @Public()
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = await this.authService.login(body);
    res.cookie('access_token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000,
      path: '/',
    });
    return { message: 'Logged in' };
  }
  @Get('me')
  me(@Req() req: Request & { user: JwtPayload }) {
    return this.authService.me(req.user.sub);
  }
  @Post('logout')
  @Public()
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('access_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    });
  }

  @Get('42')
  @Public()
  async loginWith42(@Req() req: Request, @Res() res: Response) {
    const redirectUri = `${req.protocol}://${req.get('host')}:8443/api/auth/42/callback`;
    const state = randomBytes(16).toString('hex');
    res.cookie('oauth_state', state, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax', // le cookie est renvoyé lors d'une navigation top-level en GET → possibilité de comparer
      maxAge: 5 * 60 * 1000, // 5 min : le handshake est bref
      path: '/',
    });
    const params = new URLSearchParams({
      client_id: this.config.getOrThrow('OAUTH_CLIENT_UID'),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public',
      state,
    });
    const url = `https://api.intra.42.fr/oauth/authorize?${params.toString()}`;
    res.redirect(url);
  }

  @Get('42/callback')
  @Public()
  async callback42(@Req() req: Request, @Res() res: Response) {
    const redirectUri = `${req.protocol}://${req.get('host')}:8443/api/auth/42/callback`;
    const code = req.query.code as string;
    const returnedState = req.query.state as string;
    const savedState = req.cookies['oauth_state'];
    if (!returnedState || returnedState !== savedState) {
      throw new UnauthorizedException('Invalid state');
    }
    res.clearCookie('oauth_state', { path: '/' }); // usage unique
    const token = await this.authService.loginWith42(code, redirectUri);
    res.cookie('access_token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000,
      path: '/',
    });
    res.redirect('/'); // la page d'accueil connectée
  }
}
