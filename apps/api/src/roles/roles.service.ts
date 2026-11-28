import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreatedRole,
  CreateRoleInput,
  ListRolesQuery,
  PermissionCatalogItem,
  RoleListItem,
  RoleOption,
  UpdateRoleInput,
} from '@platform/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { formatPermission } from '../common/utils/permission';
import {
  assertOtherCriticalUserExists,
  hasCriticalPermissions,
  runSerializableTransaction,
  type PermissionKey,
} from '../common/policies/critical-administrator.policy';

export type {
  CreatedRole,
  CreateRoleInput,
  ListRolesQuery,
  PermissionCatalogItem,
  RoleListItem,
  RoleOption,
  UpdateRoleInput,
} from '@platform/shared';

const roleWithPermissions = Prisma.validator<Prisma.RoleDefaultArgs>()({
  include: {
    rolePermissions: {
      include: {
        permission: true,
      },
    },
  },
});

export type RoleWithPermissions = Prisma.RoleGetPayload<
  typeof roleWithPermissions
>;

const roleListItem = Prisma.validator<Prisma.RoleDefaultArgs>()({
  select: {
    id: true,
    name: true,
    isActive: true,
    rolePermissions: {
      select: {
        permission: {
          select: {
            resource: true,
            action: true,
          },
        },
      },
    },
  },
});

type RoleListItemRecord = Prisma.RoleGetPayload<typeof roleListItem>;

const createdRole = Prisma.validator<Prisma.RoleDefaultArgs>()({
  select: {
    id: true,
    name: true,
    isActive: true,
    rolePermissions: {
      select: {
        permission: {
          select: { resource: true, action: true },
        },
      },
    },
  },
});

type CreatedRoleRecord = Prisma.RoleGetPayload<typeof createdRole>;

interface NormalizedRoleUpdate {
  name?: string;
  permissionIds?: string[];
  isActive?: boolean;
}

const ROLE_NAME_CONFLICT_MESSAGE = 'Role name already in use';
const INVALID_PERMISSIONS_MESSAGE = 'Invalid permission IDs';
const ROLE_NOT_FOUND_MESSAGE = 'Role not found';
const ACTIVE_USERS_CONFLICT_MESSAGE = 'Role has active assigned users';
const EMPTY_UPDATE_MESSAGE = 'At least one update field is required';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async createForTenant(
    tenantId: string,
    input: CreateRoleInput,
  ): Promise<CreatedRole> {
    const name = input.name.trim();
    const permissionIds = [...new Set(input.permissionIds)];
    await this.assertNameAvailable(tenantId, name);
    await this.assertPermissionsExist(permissionIds);

    return this.createRole(tenantId, name, permissionIds);
  }

  async updateForTenant(
    tenantId: string,
    roleId: string,
    input: UpdateRoleInput,
  ): Promise<CreatedRole> {
    this.assertUpdateInput(input);
    const command = this.normalizeUpdate(input);

    try {
      return await runSerializableTransaction(this.prisma, (transaction) =>
        this.updateRoleTransaction(transaction, tenantId, roleId, command),
      );
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(ROLE_NAME_CONFLICT_MESSAGE);
      }

      throw error;
    }
  }

  async findActiveWithPermissions(
    tenantId: string,
    roleId: string,
  ): Promise<RoleWithPermissions> {
    const role = await this.prisma.role.findFirst({
      where: {
        id: roleId,
        tenantId,
        isActive: true,
      },
      include: roleWithPermissions.include,
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    return role;
  }

  async listForTenant(
    tenantId: string,
    query: ListRolesQuery,
  ): Promise<RoleListItem[]> {
    const roles = await this.prisma.role.findMany({
      where: {
        tenantId,
        ...(query.status !== 'all' && {
          isActive: query.status === 'active',
        }),
      },
      select: roleListItem.select,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return roles.map((role) => this.toRoleListItem(role));
  }

  async findOneForTenant(
    tenantId: string,
    roleId: string,
  ): Promise<RoleListItem> {
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId },
      select: roleListItem.select,
    });

    if (!role) {
      throw new NotFoundException(ROLE_NOT_FOUND_MESSAGE);
    }

    return this.toRoleListItem(role);
  }

  findActiveOptionsForTenant(tenantId: string): Promise<RoleOption[]> {
    return this.prisma.role.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async findAllPermissions(): Promise<PermissionCatalogItem[]> {
    const permissions = await this.prisma.permission.findMany({
      select: { id: true, resource: true, action: true },
      orderBy: [{ resource: 'asc' }, { action: 'asc' }, { id: 'asc' }],
    });

    return permissions.map((permission) => ({
      ...permission,
      key: formatPermission(permission.resource, permission.action),
    }));
  }

  private toRoleListItem(role: RoleListItemRecord): RoleListItem {
    const permissions = role.rolePermissions
      .map(({ permission }) =>
        formatPermission(permission.resource, permission.action),
      )
      .sort();

    return {
      id: role.id,
      name: role.name,
      isActive: role.isActive,
      permissions,
    };
  }

  private assertUpdateInput(input: UpdateRoleInput): void {
    if (
      input.name === undefined &&
      input.permissionIds === undefined &&
      input.isActive === undefined
    ) {
      throw new BadRequestException(EMPTY_UPDATE_MESSAGE);
    }
  }

  private normalizeUpdate(input: UpdateRoleInput): NormalizedRoleUpdate {
    return {
      ...(input.name !== undefined && { name: input.name.trim() }),
      ...(input.permissionIds !== undefined && {
        permissionIds: [...new Set(input.permissionIds)],
      }),
      ...(input.isActive !== undefined && { isActive: input.isActive }),
    };
  }

  private async updateRoleTransaction(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    roleId: string,
    command: NormalizedRoleUpdate,
  ): Promise<CreatedRole> {
    const current = await this.findRoleForUpdate(
      transaction,
      tenantId,
      roleId,
    );
    await this.validateUpdate(transaction, tenantId, roleId, current, command);

    if (command.permissionIds !== undefined) {
      await this.replacePermissions(
        transaction,
        roleId,
        command.permissionIds,
      );
    }

    return this.updateRoleRecord(transaction, roleId, command);
  }

  private async validateUpdate(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    roleId: string,
    current: {
      name: string;
      isActive: boolean;
      rolePermissions: { permission: PermissionKey }[];
    },
    command: NormalizedRoleUpdate,
  ): Promise<void> {
    if (command.name !== undefined && command.name !== current.name) {
      await this.assertTransactionNameAvailable(
        transaction,
        tenantId,
        command.name,
      );
    }

    let nextPermissions: PermissionKey[] | undefined;
    if (command.permissionIds !== undefined) {
      nextPermissions = await this.findTransactionPermissions(
        transaction,
        command.permissionIds,
      );
    }

    await this.assertPreservesAdministrator(
      transaction,
      tenantId,
      roleId,
      current,
      command,
      nextPermissions,
    );

    if (command.isActive === false) {
      await this.assertNoActiveUsers(transaction, tenantId, roleId);
    }
  }

  private async updateRoleRecord(
    transaction: Prisma.TransactionClient,
    roleId: string,
    command: NormalizedRoleUpdate,
  ): Promise<CreatedRole> {
    const role = await transaction.role.update({
      where: { id: roleId },
      data: {
        ...(command.name !== undefined && { name: command.name }),
        ...(command.isActive !== undefined && {
          isActive: command.isActive,
        }),
      },
      select: createdRole.select,
    });

    return this.toCreatedRole(role);
  }

  private async findRoleForUpdate(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    roleId: string,
  ): Promise<{
    id: string;
    name: string;
    isActive: boolean;
    rolePermissions: { permission: PermissionKey }[];
  }> {
    const role = await transaction.role.findFirst({
      where: { id: roleId, tenantId },
      select: {
        id: true,
        name: true,
        isActive: true,
        rolePermissions: {
          select: {
            permission: { select: { resource: true, action: true } },
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundException(ROLE_NOT_FOUND_MESSAGE);
    }

    return role;
  }

  private async assertTransactionNameAvailable(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    name: string,
  ): Promise<void> {
    const existingRole = await transaction.role.findUnique({
      where: { tenantId_name: { tenantId, name } },
      select: { id: true },
    });

    if (existingRole) {
      throw new ConflictException(ROLE_NAME_CONFLICT_MESSAGE);
    }
  }

  private async findTransactionPermissions(
    transaction: Prisma.TransactionClient,
    permissionIds: string[],
  ): Promise<(PermissionKey & { id: string })[]> {
    if (permissionIds.length === 0) {
      return [];
    }

    const permissions = await transaction.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { id: true, resource: true, action: true },
    });

    if (permissions.length !== permissionIds.length) {
      throw new BadRequestException(INVALID_PERMISSIONS_MESSAGE);
    }

    return permissions;
  }

  private async assertPreservesAdministrator(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    roleId: string,
    current: {
      isActive: boolean;
      rolePermissions: { permission: PermissionKey }[];
    },
    command: NormalizedRoleUpdate,
    nextPermissions: PermissionKey[] | undefined,
  ): Promise<void> {
    const currentPermissions = current.rolePermissions.map(
      ({ permission }) => permission,
    );
    const currentlyCritical =
      current.isActive && hasCriticalPermissions(currentPermissions);
    const remainsCritical =
      (command.isActive ?? current.isActive) &&
      hasCriticalPermissions(nextPermissions ?? currentPermissions);

    if (!currentlyCritical || remainsCritical) {
      return;
    }

    const activeUsers = await transaction.user.count({
      where: { tenantId, roleId, isActive: true },
    });
    if (activeUsers === 0) {
      return;
    }

    await assertOtherCriticalUserExists(transaction, tenantId, { roleId });
  }

  private async assertNoActiveUsers(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    roleId: string,
  ): Promise<void> {
    const activeUsers = await transaction.user.count({
      where: { tenantId, roleId, isActive: true },
    });

    if (activeUsers > 0) {
      throw new ConflictException(ACTIVE_USERS_CONFLICT_MESSAGE);
    }
  }

  private async replacePermissions(
    transaction: Prisma.TransactionClient,
    roleId: string,
    permissionIds: string[],
  ): Promise<void> {
    await transaction.rolePermission.deleteMany({ where: { roleId } });

    if (permissionIds.length === 0) {
      return;
    }

    await transaction.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
    });
  }

  private async assertNameAvailable(
    tenantId: string,
    name: string,
  ): Promise<void> {
    const existingRole = await this.prisma.role.findUnique({
      where: { tenantId_name: { tenantId, name } },
      select: { id: true },
    });

    if (existingRole) {
      throw new ConflictException(ROLE_NAME_CONFLICT_MESSAGE);
    }
  }

  private async assertPermissionsExist(permissionIds: string[]): Promise<void> {
    if (permissionIds.length === 0) {
      return;
    }

    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: permissionIds } },
      select: { id: true },
    });

    if (permissions.length !== permissionIds.length) {
      throw new BadRequestException(INVALID_PERMISSIONS_MESSAGE);
    }
  }

  private async createRole(
    tenantId: string,
    name: string,
    permissionIds: string[],
  ): Promise<CreatedRole> {
    try {
      const role = await this.prisma.role.create({
        data: {
          tenantId,
          name,
          rolePermissions: {
            create: permissionIds.map((permissionId) => ({ permissionId })),
          },
        },
        select: createdRole.select,
      });

      return this.toCreatedRole(role);
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(ROLE_NAME_CONFLICT_MESSAGE);
      }

      throw error;
    }
  }

  private toCreatedRole(role: CreatedRoleRecord): CreatedRole {
    const permissions = role.rolePermissions
      .map(({ permission }) =>
        formatPermission(permission.resource, permission.action),
      )
      .sort();

    return { id: role.id, name: role.name, isActive: role.isActive, permissions };
  }

  private isUniqueConstraintError(
    error: unknown,
  ): error is Prisma.PrismaClientKnownRequestError {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}
