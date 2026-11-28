import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { formatPermission } from '../common/utils/permission';
import {
  type SessionIdentity,
  UsersService,
} from '../users/users.service';
import { ACCESS_TOKEN_COOKIE_NAME } from './access-token-cookie';
import type { AuthenticatedPrincipal } from './interfaces/authenticated-principal.interface';
import type { AccessTokenPayload } from './interfaces/access-token-payload.interface';

export function extractAccessTokenFromCookie(request: Request): string | null {
  const cookies = request.cookies as unknown;

  if (!cookies || typeof cookies !== 'object') {
    return null;
  }

  const token = (cookies as Record<string, unknown>)[ACCESS_TOKEN_COOKIE_NAME];
  return typeof token === 'string' ? token : null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: extractAccessTokenFromCookie,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedPrincipal> {
    const identity =
      await this.usersService.findActiveSessionIdentityBySignedSubject(
        payload.sub,
      );

    if (!identity) {
      throw new UnauthorizedException();
    }

    return {
      id: identity.id,
      sub: identity.id,
      tenantId: identity.tenantId,
      email: identity.email,
      role: identity.role.name,
      permissions: this.buildPermissions(identity),
    };
  }

  private buildPermissions(identity: SessionIdentity): string[] {
    const permissions = identity.role.rolePermissions.map(
      ({ permission }) =>
        formatPermission(permission.resource, permission.action),
    );

    return [...new Set(permissions)].sort();
  }
}
