import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { formatPermission } from '../common/utils/permission';
import type { AuthenticationUser } from '../users/users.service';
import { UsersService } from '../users/users.service';
import { AuthTokenService } from './auth-token.service';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid credentials';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly authTokenService: AuthTokenService,
  ) {}

  async signIn(email: string, password: string): Promise<string> {
    const normalizedEmail = this.normalizeEmail(email);
    const user =
      await this.usersService.findActiveForAuthenticationByEmail(
        normalizedEmail,
      );

    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    return this.authTokenService.signAccessToken({
      sub: user.id,
      email: this.normalizeEmail(user.email),
      role: user.role.name,
      permissions: this.buildPermissions(user),
    });
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private buildPermissions(user: AuthenticationUser): string[] {
    const permissions = user.role.rolePermissions.map(
      ({ permission }) =>
        formatPermission(permission.resource, permission.action),
    );

    return [...new Set(permissions)].sort();
  }
}
