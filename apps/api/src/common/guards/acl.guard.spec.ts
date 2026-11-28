import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../auth/interfaces/authenticated-principal.interface';
import { Public } from '../decorators/public.decorator';
import { RequirePermission } from '../decorators/require-permission.decorator';
import { AclGuard } from './acl.guard';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

describe('AclGuard', () => {
  const principal: AuthenticatedPrincipal = {
    id: 'user-1',
    sub: 'user-1',
    tenantId: 'tenant-1',
    email: 'user@example.com',
    role: 'member',
    permissions: ['users:read'],
  };

  const createContext = (
    handler: (...args: never[]) => unknown,
    controller: new (...args: never[]) => unknown,
    request: RequestWithPrincipal = {},
  ): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  it('allows public routes without a principal', () => {
    class TestController {
      @Public()
      @RequirePermission('users', 'read')
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController);

    expect(new AclGuard(new Reflector()).canActivate(context)).toBe(true);
  });

  it('allows authenticated routes without permission metadata', () => {
    class TestController {
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController, {
      user: principal,
    });

    expect(new AclGuard(new Reflector()).canActivate(context)).toBe(true);
  });

  it('allows a principal with the exact required permission', () => {
    class TestController {
      @RequirePermission('users', 'read')
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController, {
      user: principal,
    });

    expect(new AclGuard(new Reflector()).canActivate(context)).toBe(true);
  });

  it('rejects a principal without the required permission', () => {
    class TestController {
      @RequirePermission('users', 'write')
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController, {
      user: principal,
    });

    expect(() => new AclGuard(new Reflector()).canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('rejects a protected route when the principal is absent', () => {
    class TestController {
      @RequirePermission('users', 'read')
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController);

    expect(() => new AclGuard(new Reflector()).canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it.each([
    ['users:reader'],
    ['Users:read'],
    ['users:READ'],
  ])('does not accept the non-exact permission %s', (permission) => {
    class TestController {
      @RequirePermission('users', 'read')
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController, {
      user: { ...principal, permissions: [permission] },
    });

    expect(() => new AclGuard(new Reflector()).canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('gives handler permission metadata precedence over class metadata', () => {
    @RequirePermission('users', 'read')
    class TestController {
      @RequirePermission('users', 'write')
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController, {
      user: { ...principal, permissions: ['users:write'] },
    });

    expect(new AclGuard(new Reflector()).canActivate(context)).toBe(true);
  });

  it('uses class permission metadata when the handler has none', () => {
    @RequirePermission('users', 'read')
    class TestController {
      route(this: void) {}
    }
    const context = createContext(TestController.prototype.route, TestController, {
      user: principal,
    });

    expect(new AclGuard(new Reflector()).canActivate(context)).toBe(true);
  });
});
