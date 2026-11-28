import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../auth/interfaces/authenticated-principal.interface';
import { currentUserFactory } from './current-user.decorator';

describe('CurrentUser', () => {
  it('returns the typed authenticated principal from request.user', () => {
    const principal: AuthenticatedPrincipal = {
      id: '761fc264-7818-4fc0-9463-251554998c1c',
      sub: '761fc264-7818-4fc0-9463-251554998c1c',
      tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
      email: 'user@example.com',
      role: 'admin',
      permissions: ['users:read'],
    };
    const request = { user: principal } as Request & {
      user: AuthenticatedPrincipal;
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext;

    expect(currentUserFactory(undefined, context)).toBe(principal);
  });
});
