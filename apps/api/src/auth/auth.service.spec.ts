import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { AuthTokenService } from './auth-token.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
}));

describe('AuthService', () => {
  const authenticationUser = {
    id: '761fc264-7818-4fc0-9463-251554998c1c',
    email: 'user@example.com',
    passwordHash: 'hashed-password',
    role: {
      name: 'admin',
      rolePermissions: [
        { permission: { resource: 'users', action: 'write' } },
        { permission: { resource: 'appointments', action: 'read' } },
        { permission: { resource: 'users', action: 'write' } },
        { permission: { resource: 'users', action: 'read' } },
      ],
    },
  };
  const usersService = {
    findActiveForAuthenticationByEmail: jest.fn(),
  };
  const authTokenService = {
    signAccessToken: jest.fn(),
  };
  const service = new AuthService(
    usersService as unknown as UsersService,
    authTokenService as unknown as AuthTokenService,
  );
  const compare = bcrypt.compare as jest.MockedFunction<
    (password: string, hash: string) => Promise<boolean>
  >;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normalizes credentials and signs deterministic explicit claims', async () => {
    usersService.findActiveForAuthenticationByEmail.mockResolvedValue(
      authenticationUser,
    );
    compare.mockResolvedValue(true);
    authTokenService.signAccessToken.mockResolvedValue('access-token');

    await expect(
      service.signIn('  USER@Example.COM ', 'plain-password'),
    ).resolves.toBe('access-token');

    expect(
      usersService.findActiveForAuthenticationByEmail,
    ).toHaveBeenCalledWith('user@example.com');
    expect(compare).toHaveBeenCalledWith(
      'plain-password',
      authenticationUser.passwordHash,
    );
    expect(authTokenService.signAccessToken).toHaveBeenCalledWith({
      sub: authenticationUser.id,
      email: 'user@example.com',
      role: 'admin',
      permissions: [
        'appointments:read',
        'users:read',
        'users:write',
      ],
    });
  });

  it('rejects an unknown email with the generic authentication error', async () => {
    usersService.findActiveForAuthenticationByEmail.mockResolvedValue(null);

    await expect(
      service.signIn('missing@example.com', 'plain-password'),
    ).rejects.toEqual(new UnauthorizedException('Invalid credentials'));
    expect(compare).not.toHaveBeenCalled();
    expect(authTokenService.signAccessToken).not.toHaveBeenCalled();
  });

  it('rejects an invalid password with the same generic error', async () => {
    usersService.findActiveForAuthenticationByEmail.mockResolvedValue(
      authenticationUser,
    );
    compare.mockResolvedValue(false);

    await expect(
      service.signIn('user@example.com', 'wrong-password'),
    ).rejects.toEqual(new UnauthorizedException('Invalid credentials'));
    expect(authTokenService.signAccessToken).not.toHaveBeenCalled();
  });
});
