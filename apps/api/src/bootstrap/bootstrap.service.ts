import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import { BootstrapConfig } from './bootstrap-config';

const ADMIN_ROLE_NAME = 'admin';
const BCRYPT_ROUNDS = 12;

export const INITIAL_PERMISSIONS = [
  { resource: 'users', action: 'read' },
  { resource: 'users', action: 'write' },
  { resource: 'roles', action: 'read' },
  { resource: 'roles', action: 'write' },
] as const;

export interface BootstrapResult {
  tenantSlug: string;
  adminEmail: string;
}

export class BootstrapService {
  constructor(private readonly prisma: Pick<PrismaService, '$transaction'>) {}

  async run(config: BootstrapConfig): Promise<BootstrapResult> {
    await this.prisma.$transaction(async (transaction) => {
      const tenant = await this.upsertTenant(transaction, config);
      const role = await this.upsertAdminRole(transaction, tenant.id);
      const permissionIds = await this.upsertPermissions(transaction);

      await this.assignPermissions(transaction, role.id, permissionIds);
      await this.upsertAdminUser(transaction, config, tenant.id, role.id);
    });

    return {
      tenantSlug: config.tenantSlug,
      adminEmail: config.adminEmail,
    };
  }

  async resetAdminPassword(config: BootstrapConfig): Promise<void> {
    const passwordHash = await bcrypt.hash(config.adminPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction(async (transaction) => {
      const admin = await transaction.user.findFirst({
        where: {
          email: config.adminEmail,
          tenant: { slug: config.tenantSlug },
          role: { name: ADMIN_ROLE_NAME },
        },
        select: { id: true },
      });

      if (!admin) {
        throw new Error('Bootstrap admin not found for the configured tenant');
      }

      await transaction.user.update({
        where: { id: admin.id },
        data: { passwordHash },
      });
    });
  }

  private upsertTenant(
    transaction: Prisma.TransactionClient,
    config: BootstrapConfig,
  ) {
    return transaction.tenant.upsert({
      where: { slug: config.tenantSlug },
      create: { slug: config.tenantSlug, name: config.tenantName },
      update: { name: config.tenantName, isActive: true },
    });
  }

  private upsertAdminRole(
    transaction: Prisma.TransactionClient,
    tenantId: string,
  ) {
    return transaction.role.upsert({
      where: { tenantId_name: { tenantId, name: ADMIN_ROLE_NAME } },
      create: { tenantId, name: ADMIN_ROLE_NAME },
      update: { isActive: true },
    });
  }

  private async upsertPermissions(
    transaction: Prisma.TransactionClient,
  ): Promise<string[]> {
    const permissions = await Promise.all(
      INITIAL_PERMISSIONS.map((permission) =>
        transaction.permission.upsert({
          where: { resource_action: permission },
          create: permission,
          update: {},
        }),
      ),
    );

    return permissions.map((permission) => permission.id);
  }

  private assignPermissions(
    transaction: Prisma.TransactionClient,
    roleId: string,
    permissionIds: string[],
  ) {
    return transaction.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
      skipDuplicates: true,
    });
  }

  private async upsertAdminUser(
    transaction: Prisma.TransactionClient,
    config: BootstrapConfig,
    tenantId: string,
    roleId: string,
  ): Promise<void> {
    const existingUser = await transaction.user.findUnique({
      where: { email: config.adminEmail },
      select: { id: true, tenantId: true },
    });

    if (existingUser && existingUser.tenantId !== tenantId) {
      throw new Error(
        `Bootstrap admin email ${config.adminEmail} already belongs to another tenant`,
      );
    }

    if (existingUser) {
      await transaction.user.update({
        where: { id: existingUser.id },
        data: { roleId, isActive: true },
      });
      return;
    }

    const passwordHash = await bcrypt.hash(config.adminPassword, BCRYPT_ROUNDS);
    await transaction.user.create({
      data: {
        tenantId,
        roleId,
        email: config.adminEmail,
        passwordHash,
      },
    });
  }
}
