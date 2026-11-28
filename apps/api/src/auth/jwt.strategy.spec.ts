import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { UsersService } from '../users/users.service';
import type { AccessTokenPayload } from './interfaces/access-token-payload.interface';
import { extractAccessTokenFromCookie, JwtStrategy } from './jwt.strategy';

describe('extractAccessTokenFromCookie', () => {
  it('extracts only the centralized access-token cookie', () => {
    const request = {
      cookies: { access_token: 'cookie-token' },
      headers: { authorization: 'Bearer header-token' },
    } as unknown as Request;

    expect(extractAccessTokenFromCookie(request)).toBe('cookie-token');
  });

  it('does not fall back to the Authorization header', () => {
    const request = {
      headers: { authorization: 'Bearer header-token' },
    } as Request;

    expect(extractAccessTokenFromCookie(request)).toBeNull();
  });
});

describe('JwtStrategy', () => {
  const usersService = {
    findActiveSessionIdentityBySignedSubject: jest.fn(),
  };
  const configService = {
    getOrThrow: jest.fn().mockReturnValue('test-jwt-secret'),
  };
  const strategy = new JwtStrategy(
    configService as unknown as ConfigService,
    usersService as unknown as UsersService,
  );
  const payload: AccessTokenPayload = {
    sub: '761fc264-7818-4fc0-9463-251554998c1c',
    email: 'stale@example.com',
    role: 'stale-role',
    permissions: ['stale:claim'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('derives tenant and canonical authorization data from the database', async () => {
    usersService.findActiveSessionIdentityBySignedSubject.mockResolvedValue({
      id: payload.sub,
      tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
      email: 'current@example.com',
      role: {
        name: 'admin',
        rolePermissions: [
          { permission: { resource: 'users', action: 'read' } },
          { permission: { resource: 'users', action: 'read' } },
          { permission: { resource: 'roles', action: 'write' } },
        ],
      },
    });

    await expect(strategy.validate(payload)).resolves.toEqual({
      id: payload.sub,
      sub: payload.sub,
      tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
      email: 'current@example.com',
      role: 'admin',
      permissions: ['roles:write', 'users:read'],
    });
    expect(
      usersService.findActiveSessionIdentityBySignedSubject,
    ).toHaveBeenCalledWith(payload.sub);
  });

  it('rejects an absent or inactive session with a generic error', async () => {
    usersService.findActiveSessionIdentityBySignedSubject.mockResolvedValue(
      null,
    );

    await expect(strategy.validate(payload)).rejects.toEqual(
      new UnauthorizedException('Unauthorized'),
    );
  });
});
