import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export const ADMIN_PRESERVATION_CONFLICT_MESSAGE =
  'Tenant must retain an active administrator';
export const CONCURRENT_UPDATE_CONFLICT_MESSAGE =
  'Concurrent update conflict; please retry';

const CRITICAL_PERMISSIONS = [
  { resource: 'users', action: 'write' },
  { resource: 'roles', action: 'write' },
] as const;

export interface PermissionKey {
  resource: string;
  action: string;
}

export function hasCriticalPermissions(
  permissions: readonly PermissionKey[],
): boolean {
  return CRITICAL_PERMISSIONS.every((required) =>
    permissions.some(
      (permission) =>
        permission.resource === required.resource &&
        permission.action === required.action,
    ),
  );
}

export function criticalRoleRelationFilter(): Prisma.RoleWhereInput {
  return {
    isActive: true,
    AND: CRITICAL_PERMISSIONS.map((permission) => ({
      rolePermissions: { some: { permission } },
    })),
  };
}

export async function assertOtherCriticalUserExists(
  transaction: Prisma.TransactionClient,
  tenantId: string,
  exclusion: { userId?: string; roleId?: string },
): Promise<void> {
  const otherAdministrator = await transaction.user.findFirst({
    where: {
      tenantId,
      isActive: true,
      ...(exclusion.userId !== undefined && {
        id: { not: exclusion.userId },
      }),
      ...(exclusion.roleId !== undefined && {
        roleId: { not: exclusion.roleId },
      }),
      role: criticalRoleRelationFilter(),
    },
    select: { id: true },
  });

  if (!otherAdministrator) {
    throw new ConflictException(ADMIN_PRESERVATION_CONFLICT_MESSAGE);
  }
}

export async function runSerializableTransaction<T>(
  prisma: PrismaService,
  operation: (transaction: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error: unknown) {
    if (isSerializationConflict(error)) {
      throw new ConflictException(CONCURRENT_UPDATE_CONFLICT_MESSAGE);
    }

    throw error;
  }
}

function isSerializationConflict(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2034'
  );
}
