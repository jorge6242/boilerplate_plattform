import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type {
  AuthenticationResponse,
  CurrentSessionResponse,
  SignOutResponse,
} from '@platform/shared';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  createAccessTokenCookieOptions,
  createClearAccessTokenCookieOptions,
} from './access-token-cookie';
import { AuthService } from './auth.service';
import { SignInDto } from './dto/sign-in.dto';
import type { AuthenticatedPrincipal } from './interfaces/authenticated-principal.interface';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('sign-in')
  async signIn(
    @Body() dto: SignInDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthenticationResponse> {
    const accessToken = await this.authService.signIn(dto.email, dto.password);
    const nodeEnv = this.configService.getOrThrow<string>('NODE_ENV');

    response.cookie(
      ACCESS_TOKEN_COOKIE_NAME,
      accessToken,
      createAccessTokenCookieOptions(nodeEnv),
    );

    return { authenticated: true };
  }

  @Get('me')
  me(@CurrentUser() principal: AuthenticatedPrincipal): CurrentSessionResponse {
    return {
      id: principal.id,
      tenantId: principal.tenantId,
      email: principal.email,
      role: principal.role,
      permissions: principal.permissions,
    };
  }

  @Public()
  @Post('sign-out')
  signOut(
    @Res({ passthrough: true }) response: Response,
  ): SignOutResponse {
    const nodeEnv = this.configService.getOrThrow<string>('NODE_ENV');

    response.clearCookie(
      ACCESS_TOKEN_COOKIE_NAME,
      createClearAccessTokenCookieOptions(nodeEnv),
    );

    return { authenticated: false };
  }
}
