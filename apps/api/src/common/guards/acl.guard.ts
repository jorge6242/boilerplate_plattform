import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../auth/interfaces/authenticated-principal.interface';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import type { Permission } from '../utils/permission';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class AclGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.isPublic(context)) {
      return true;
    }

    const permission = this.getRequiredPermission(context);
    if (!permission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    if (!request.user?.permissions.includes(permission)) {
      throw new ForbiddenException();
    }

    return true;
  }

  private isPublic(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }

  private getRequiredPermission(
    context: ExecutionContext,
  ): Permission | undefined {
    return this.reflector.getAllAndOverride<Permission>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
  }
}
