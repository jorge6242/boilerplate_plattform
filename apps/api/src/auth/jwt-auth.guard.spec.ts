import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const context = {
    getHandler: jest.fn(),
    getClass: jest.fn(),
  } as unknown as ExecutionContext;
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new JwtAuthGuard(reflector as unknown as Reflector);
  const parentPrototype = Object.getPrototypeOf(JwtAuthGuard.prototype) as {
    canActivate(context: ExecutionContext): boolean;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('bypasses Passport when the route is public', () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const passportCanActivate = jest.spyOn(parentPrototype, 'canActivate');

    expect(guard.canActivate(context)).toBe(true);
    expect(passportCanActivate).not.toHaveBeenCalled();
  });

  it('delegates private routes to the JWT Passport guard', () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    const passportCanActivate = jest
      .spyOn(parentPrototype, 'canActivate')
      .mockReturnValue(true);

    expect(guard.canActivate(context)).toBe(true);
    expect(passportCanActivate).toHaveBeenCalledWith(context);
  });
});
