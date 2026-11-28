import { JwtService } from '@nestjs/jwt';
import { AuthTokenService } from './auth-token.service';
import type { AccessTokenPayload } from './interfaces/access-token-payload.interface';

describe('AuthTokenService', () => {
  it('signs only the allowed access-token claims asynchronously', async () => {
    const signAsync = jest.fn().mockResolvedValue('signed-token');
    const jwtService = { signAsync } as unknown as JwtService;
    const service = new AuthTokenService(jwtService);
    const source: AccessTokenPayload & { passwordHash: string; tenantId: string } = {
      sub: 'user-id',
      email: 'user@example.com',
      role: 'admin',
      permissions: ['users:read', 'users:write'],
      passwordHash: 'must-not-leak',
      tenantId: 'must-not-leak',
    };

    await expect(service.signAccessToken(source)).resolves.toBe('signed-token');
    expect(signAsync).toHaveBeenCalledWith({
      sub: 'user-id',
      email: 'user@example.com',
      role: 'admin',
      permissions: ['users:read', 'users:write'],
    });
  });
});
