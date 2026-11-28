import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../auth/interfaces/authenticated-principal.interface';

type AuthenticatedRequest = Request & {
  user: AuthenticatedPrincipal;
};

export function currentUserFactory(
  _data: undefined,
  context: ExecutionContext,
): AuthenticatedPrincipal {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().user;
}

export const CurrentUser = createParamDecorator<
  undefined,
  AuthenticatedPrincipal
>(currentUserFactory);
