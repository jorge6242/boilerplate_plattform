import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AccessTokenPayload } from './interfaces/access-token-payload.interface';

@Injectable()
export class AuthTokenService {
  constructor(private readonly jwtService: JwtService) {}

  signAccessToken(source: AccessTokenPayload): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: source.sub,
      email: source.email,
      role: source.role,
      permissions: source.permissions,
    };

    return this.jwtService.signAsync(payload);
  }
}
