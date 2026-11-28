import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  THROTTLER_LIMIT,
  THROTTLER_TTL,
} from '@nestjs/throttler/dist/throttler.constants';
import type {
  AuthenticationResponse,
  CurrentSessionResponse,
  SignInRequest,
  SignOutResponse,
} from '@platform/shared';
import type { Response } from 'express';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  createAccessTokenCookieOptions,
  createClearAccessTokenCookieOptions,
} from './access-token-cookie';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { SignInDto } from './dto/sign-in.dto';
import type { AuthenticatedPrincipal } from './interfaces/authenticated-principal.interface';

describe('AuthController', () => {
  const authService = { signIn: jest.fn() };
  const configService = { getOrThrow: jest.fn().mockReturnValue('test') };
  const cookie = jest.fn();
  const clearCookie = jest.fn();
  const response = { cookie, clearCookie } as unknown as Response;
  const controller = new AuthController(
    authService as unknown as AuthService,
    configService as unknown as ConfigService,
  );
  const dto: SignInDto & SignInRequest = {
    email: 'user@example.com',
    password: 'plain-password',
  };
  const principal: AuthenticatedPrincipal = {
    id: '761fc264-7818-4fc0-9463-251554998c1c',
    sub: '761fc264-7818-4fc0-9463-251554998c1c',
    tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
    email: 'user@example.com',
    role: 'admin',
    permissions: ['users:read'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    configService.getOrThrow.mockReturnValue('test');
  });

  it('is public and applies the strict sign-in throttle', () => {
    const handler = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'signIn',
    )?.value as object;

    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBe(true);
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, handler)).toBe(5);
    expect(Reflect.getMetadata(`${THROTTLER_TTL}default`, handler)).toBe(60_000);
  });

  it('delegates authentication and returns no token in the body', async () => {
    authService.signIn.mockResolvedValue('signed-access-token');
    const expected: AuthenticationResponse = { authenticated: true };

    await expect(controller.signIn(dto, response)).resolves.toEqual(expected);

    expect(authService.signIn).toHaveBeenCalledWith(dto.email, dto.password);
    expect(configService.getOrThrow).toHaveBeenCalledWith('NODE_ENV');
    expect(cookie).toHaveBeenCalledWith(
      ACCESS_TOKEN_COOKIE_NAME,
      'signed-access-token',
      createAccessTokenCookieOptions('test'),
    );
  });

  it('propagates UnauthorizedException without writing a cookie', async () => {
    const error = new UnauthorizedException('Invalid credentials');
    authService.signIn.mockRejectedValue(error);

    await expect(controller.signIn(dto, response)).rejects.toBe(error);
    expect(cookie).not.toHaveBeenCalled();
  });

  it('keeps /me private and returns only the safe canonical principal shape', () => {
    const handler = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'me',
    )?.value as object;
    const expectedSession: CurrentSessionResponse = {
      id: principal.id,
      tenantId: principal.tenantId,
      email: principal.email,
      role: principal.role,
      permissions: principal.permissions,
    };

    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBeUndefined();
    expect(controller.me(principal)).toEqual(expectedSession);
    expect(controller.me(principal)).not.toHaveProperty('sub');
  });

  it('makes sign-out public and clears the centralized cookie idempotently', () => {
    const handler = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'signOut',
    )?.value as object;
    const expectedSignOut: SignOutResponse = { authenticated: false };

    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).toBe(true);
    expect(controller.signOut(response)).toEqual(expectedSignOut);
    expect(configService.getOrThrow).toHaveBeenCalledWith('NODE_ENV');
    expect(clearCookie).toHaveBeenCalledWith(
      ACCESS_TOKEN_COOKIE_NAME,
      createClearAccessTokenCookieOptions('test'),
    );
    expect(controller.signOut(response)).not.toHaveProperty('token');
  });
});
