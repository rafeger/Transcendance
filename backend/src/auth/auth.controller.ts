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
import {
  RegisterDto,
  LoginDto,
  Confirm2faDto,
  Disable2faDto,
} from './auth.dto.js';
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
    const result = await this.authService.login(body);
    res.cookie(
      'access_token',
      result.twofaRequired ? result.intermediateToken : result.accessToken,
      {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        maxAge: result.twofaRequired ? 5 * 60 * 1000 : 60 * 60 * 1000, // 5 min si pending, 1 h sinon
        path: '/',
      },
    );
    return { twofaRequired: result.twofaRequired }; // le front saura s'il faut demander le code
  }

  @Post('2fa/enable')
  async enable2FA(@Req() req: Request & { user: JwtPayload }) {
    return this.authService.enable2FA(req.user.sub); // { otpauthUrl } → le front affiche le QR
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('2fa/disable')
  async disable2FA(
    @Body() body: Disable2faDto,
    @Req() req: Request & { user: JwtPayload },
  ) {
    return this.authService.disable2FA(req.user.sub, body.password, body.token);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // anti brute-force du 1ᵉʳ code
  @Post('2fa/confirm')
  async confirm2FA(
    @Body() body: Confirm2faDto,
    @Req() req: Request & { user: JwtPayload },
  ) {
    return this.authService.confirm2FA(req.user.sub, body.token); // { recoveryCodes } montrés 1 fois
  }

  @Public() // le guard refuse le token pending → l'endpoint se débrouille
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // anti brute-force du code
  @Post('2fa/login')
  async twoFactorLogin(
    @Body() body: Confirm2faDto, // on réutilise le DTO : token = le code à 6 chiffres
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const pending = req.cookies['access_token']; // le token intermédiaire posé au login
    if (!pending) throw new UnauthorizedException();
    const token = await this.authService.loginSecondStep(pending, body.token);
    res.cookie('access_token', token, {
      // on REMPLACE le pending par la vraie session
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000,
      path: '/',
    });
    return { message: 'Logged in' };
  }

  // Public : le frontend l'appelle à chaque chargement, connecté ou non.
  // Pas de session → 200 { user: null } au lieu d'un 401, car Chrome affiche
  // toute réponse 4xx en rouge dans la console (sujet : zéro erreur console).
  @Get('me')
  @Public()
  async me(@Req() req: Request) {
    const token: string | undefined = req.cookies?.access_token;
    return { user: await this.authService.sessionUser(token) };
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
      client_id: this.config.getOrThrow('OAUTH_CLIENT_ID'),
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
