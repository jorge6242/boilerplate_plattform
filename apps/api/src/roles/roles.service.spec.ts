import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RolesService } from './roles.service';

describe('RolesService', () => {
  const tenantId = 'f85762ac-4db5-46ef-93f8-c05db117a404';
  const roleId = '761fc264-7818-4fc0-9463-251554998c1c';
  const role = {
    id: roleId,
    tenantId,
    name: 'Administrator',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    rolePermissions: [
      {
        roleId,
        permissionId: '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6',
        permission: {
          id: '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6',
          resource: 'users',
          action: 'read',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      },
    ],
  };
  const prisma = {
    role: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    permission: {
      findMany: jest.fn(),
    },
    rolePermission: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    user: { count: jest.fn(), findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new RolesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('updateForTenant', () => {
    const readPermissionId = '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6';
    const writePermissionId = 'bb0fb379-0c44-422f-81c1-c68d188c76c5';

    beforeEach(() => {
      prisma.$transaction.mockImplementation(
        async (operation: (client: Prisma.TransactionClient) => Promise<unknown>) =>
          operation(prisma as unknown as Prisma.TransactionClient),
      );
      prisma.role.findFirst.mockResolvedValue({
        id: roleId,
        name: 'Administrator',
        isActive: true,
        rolePermissions: [],
      });
      prisma.role.findUnique.mockResolvedValue(null);
      prisma.permission.findMany.mockResolvedValue([
        { id: readPermissionId },
        { id: writePermissionId },
      ]);
      prisma.user.count.mockResolvedValue(0);
      prisma.role.update.mockResolvedValue({
        id: roleId,
        name: 'Operator',
        isActive: true,
        rolePermissions: [
          { permission: { resource: 'users', action: 'write' } },
          { permission: { resource: 'roles', action: 'read' } },
        ],
      });
    });

    it('renames and atomically replaces permissions with a safe ordered result', async () => {
      await expect(
        service.updateForTenant(tenantId, roleId, {
          name: '  Operator  ',
          permissionIds: [writePermissionId, readPermissionId],
        }),
      ).resolves.toEqual({
        id: roleId,
        name: 'Operator',
        isActive: true,
        permissions: ['roles:read', 'users:write'],
      });

      expect(prisma.role.findFirst).toHaveBeenCalledWith({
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
      expect(prisma.permission.findMany).toHaveBeenCalledWith({
        where: { id: { in: [writePermissionId, readPermissionId] } },
        select: { id: true, resource: true, action: true },
      });
      expect(prisma.rolePermission.deleteMany).toHaveBeenCalledWith({
        where: { roleId },
      });
      expect(prisma.rolePermission.createMany).toHaveBeenCalledWith({
        data: [
          { roleId, permissionId: writePermissionId },
          { roleId, permissionId: readPermissionId },
        ],
      });
      expect(prisma.role.update).toHaveBeenCalledWith({
        where: { id: roleId },
        data: { name: 'Operator' },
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
    });

    it('hides whether the role is absent or belongs to another tenant', async () => {
      prisma.role.findFirst.mockResolvedValue(null);

      await expect(
        service.updateForTenant(tenantId, roleId, { isActive: true }),
      ).rejects.toEqual(new NotFoundException('Role not found'));
      expect(prisma.role.update).not.toHaveBeenCalled();
    });

    it('rejects empty input before starting a transaction', async () => {
      await expect(service.updateForTenant(tenantId, roleId, {})).rejects.toEqual(
        new BadRequestException('At least one update field is required'),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects unknown permissions before replacing associations', async () => {
      prisma.permission.findMany.mockResolvedValue([{ id: readPermissionId }]);

      await expect(
        service.updateForTenant(tenantId, roleId, {
          permissionIds: [readPermissionId, writePermissionId],
        }),
      ).rejects.toEqual(new BadRequestException('Invalid permission IDs'));
      expect(prisma.rolePermission.deleteMany).not.toHaveBeenCalled();
      expect(prisma.role.update).not.toHaveBeenCalled();
    });

    it('accepts an empty permission list to remove every capability', async () => {
      prisma.role.update.mockResolvedValue({
        id: roleId,
        name: 'Administrator',
        isActive: true,
        rolePermissions: [],
      });

      await expect(
        service.updateForTenant(tenantId, roleId, { permissionIds: [] }),
      ).resolves.toEqual({
        id: roleId,
        name: 'Administrator',
        isActive: true,
        permissions: [],
      });
      expect(prisma.permission.findMany).not.toHaveBeenCalled();
      expect(prisma.rolePermission.deleteMany).toHaveBeenCalledWith({
        where: { roleId },
      });
      expect(prisma.rolePermission.createMany).not.toHaveBeenCalled();
    });

    it('blocks deactivation while active users are assigned', async () => {
      prisma.user.count.mockResolvedValue(1);

      await expect(
        service.updateForTenant(tenantId, roleId, { isActive: false }),
      ).rejects.toEqual(
        new ConflictException('Role has active assigned users'),
      );
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { tenantId, roleId, isActive: true },
      });
      expect(prisma.role.update).not.toHaveBeenCalled();
    });

    it('deactivates when only inactive users are assigned', async () => {
      prisma.role.update.mockResolvedValue({
        id: roleId,
        name: 'Administrator',
        isActive: false,
        rolePermissions: [],
      });

      await expect(
        service.updateForTenant(tenantId, roleId, { isActive: false }),
      ).resolves.toEqual({
        id: roleId,
        name: 'Administrator',
        isActive: false,
        permissions: [],
      });
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { tenantId, roleId, isActive: true },
      });
    });

    it('allows the same renamed role in another tenant by scoping name checks', async () => {
      await service.updateForTenant(tenantId, roleId, { name: 'Operator' });

      expect(prisma.role.findUnique).toHaveBeenCalledWith({
        where: { tenantId_name: { tenantId, name: 'Operator' } },
        select: { id: true },
      });
    });

    it('rejects a duplicate name in the same tenant', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: 'another-role-id' });

      await expect(
        service.updateForTenant(tenantId, roleId, { name: 'Operator' }),
      ).rejects.toEqual(new ConflictException('Role name already in use'));
      expect(prisma.role.update).not.toHaveBeenCalled();
    });

    it('translates a unique-name race into the stable conflict', async () => {
      const uniqueError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: '6.0.0' },
      );
      prisma.role.update.mockRejectedValue(uniqueError);

      await expect(
        service.updateForTenant(tenantId, roleId, { name: 'Operator' }),
      ).rejects.toEqual(new ConflictException('Role name already in use'));
    });

    it('blocks removing a critical permission from the last operational administrator role', async () => {
      prisma.role.findFirst.mockResolvedValue({
        id: roleId,
        name: 'Administrator',
        isActive: true,
        rolePermissions: [
          { permission: { id: 'users-write', resource: 'users', action: 'write' } },
          { permission: { id: 'roles-write', resource: 'roles', action: 'write' } },
        ],
      });
      prisma.permission.findMany.mockResolvedValue([
        { id: readPermissionId, resource: 'users', action: 'read' },
      ]);
      prisma.user.count.mockResolvedValue(1);
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.updateForTenant(tenantId, roleId, {
          permissionIds: [readPermissionId],
        }),
      ).rejects.toEqual(
        new ConflictException('Tenant must retain an active administrator'),
      );
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: {
          tenantId,
          isActive: true,
          roleId: { not: roleId },
          role: {
            isActive: true,
            AND: [
              {
                rolePermissions: {
                  some: {
                    permission: { resource: 'users', action: 'write' },
                  },
                },
              },
              {
                rolePermissions: {
                  some: {
                    permission: { resource: 'roles', action: 'write' },
                  },
                },
              },
            ],
          },
        },
        select: { id: true },
      });
      expect(prisma.rolePermission.deleteMany).not.toHaveBeenCalled();
    });

    it('allows critical permission removal when another critical role has an active user', async () => {
      prisma.role.findFirst.mockResolvedValue({
        id: roleId,
        name: 'Administrator',
        isActive: true,
        rolePermissions: [
          { permission: { id: 'users-write', resource: 'users', action: 'write' } },
          { permission: { id: 'roles-write', resource: 'roles', action: 'write' } },
        ],
      });
      prisma.permission.findMany.mockResolvedValue([
        { id: readPermissionId, resource: 'users', action: 'read' },
      ]);
      prisma.user.count.mockResolvedValue(1);
      prisma.user.findFirst.mockResolvedValue({ id: 'other-critical-user' });

      await expect(
        service.updateForTenant(tenantId, roleId, {
          permissionIds: [readPermissionId],
        }),
      ).resolves.toBeDefined();
      expect(prisma.rolePermission.deleteMany).toHaveBeenCalledTimes(1);
    });

    it('uses a serializable transaction for role mutations', async () => {
      await service.updateForTenant(tenantId, roleId, { name: 'Operator' });

      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    });
  });

  describe('createForTenant', () => {
    const readPermissionId = '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6';
    const writePermissionId = 'bb0fb379-0c44-422f-81c1-c68d188c76c5';

    beforeEach(() => {
      prisma.role.findUnique.mockResolvedValue(null);
      prisma.permission.findMany.mockResolvedValue([
        { id: readPermissionId },
        { id: writePermissionId },
      ]);
      prisma.role.create.mockResolvedValue({
        id: roleId,
        name: 'Operator',
        isActive: true,
        rolePermissions: [
          { permission: { resource: 'users', action: 'write' } },
          { permission: { resource: 'roles', action: 'read' } },
        ],
      });
    });

    it('normalizes the name, validates global permissions, creates atomically, and returns a safe ordered result', async () => {
      await expect(
        service.createForTenant(tenantId, {
          name: '  Operator  ',
          permissionIds: [writePermissionId, readPermissionId],
        }),
      ).resolves.toEqual({
        id: roleId,
        name: 'Operator',
        isActive: true,
        permissions: ['roles:read', 'users:write'],
      });
      expect(prisma.role.findUnique).toHaveBeenCalledWith({
        where: { tenantId_name: { tenantId, name: 'Operator' } },
        select: { id: true },
      });
      expect(prisma.permission.findMany).toHaveBeenCalledWith({
        where: { id: { in: [writePermissionId, readPermissionId] } },
        select: { id: true },
      });
      expect(prisma.role.create).toHaveBeenCalledWith({
        data: {
          tenantId,
          name: 'Operator',
          rolePermissions: {
            create: [
              { permissionId: writePermissionId },
              { permissionId: readPermissionId },
            ],
          },
        },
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
    });

    it('permits the same role name in another tenant by scoping the precheck', async () => {
      const otherTenantId = 'af0a4a9b-d76e-4eb8-9ca2-28fd61eb31d4';
      prisma.permission.findMany.mockResolvedValue([]);
      prisma.role.create.mockResolvedValue({
        id: roleId,
        name: 'Operator',
        isActive: true,
        rolePermissions: [],
      });

      await service.createForTenant(otherTenantId, {
        name: 'Operator',
        permissionIds: [],
      });

      expect(prisma.role.findUnique).toHaveBeenCalledWith({
        where: {
          tenantId_name: { tenantId: otherTenantId, name: 'Operator' },
        },
        select: { id: true },
      });
    });

    it('rejects a duplicate name in the same tenant with a stable conflict', async () => {
      prisma.role.findUnique.mockResolvedValue({ id: roleId });

      await expect(
        service.createForTenant(tenantId, {
          name: 'Operator',
          permissionIds: [],
        }),
      ).rejects.toEqual(new ConflictException('Role name already in use'));
      expect(prisma.role.create).not.toHaveBeenCalled();
    });

    it('rejects any unknown permission before creating the role', async () => {
      prisma.permission.findMany.mockResolvedValue([{ id: readPermissionId }]);

      await expect(
        service.createForTenant(tenantId, {
          name: 'Operator',
          permissionIds: [readPermissionId, writePermissionId],
        }),
      ).rejects.toEqual(new BadRequestException('Invalid permission IDs'));
      expect(prisma.role.create).not.toHaveBeenCalled();
    });

    it('supports roles without capabilities without querying the catalog', async () => {
      prisma.role.create.mockResolvedValue({
        id: roleId,
        name: 'Observer',
        isActive: true,
        rolePermissions: [],
      });

      await expect(
        service.createForTenant(tenantId, {
          name: ' Observer ',
          permissionIds: [],
        }),
      ).resolves.toEqual({
        id: roleId,
        name: 'Observer',
        isActive: true,
        permissions: [],
      });
      expect(prisma.permission.findMany).not.toHaveBeenCalled();
    });

    it('deduplicates permissions when called outside DTO validation', async () => {
      prisma.permission.findMany.mockResolvedValue([{ id: readPermissionId }]);

      await service.createForTenant(tenantId, {
        name: 'Operator',
        permissionIds: [readPermissionId, readPermissionId],
      });

      expect(prisma.role.create).toHaveBeenCalledWith({
        data: {
          tenantId,
          name: 'Operator',
          rolePermissions: { create: [{ permissionId: readPermissionId }] },
        },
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
    });

    it('translates a unique-name race into the stable conflict', async () => {
      const uniqueError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: 'P2002',
          clientVersion: '6.0.0',
          meta: { target: ['tenant_id', 'name'] },
        },
      );
      prisma.permission.findMany.mockResolvedValue([]);
      prisma.role.create.mockRejectedValue(uniqueError);

      await expect(
        service.createForTenant(tenantId, {
          name: 'Operator',
          permissionIds: [],
        }),
      ).rejects.toEqual(new ConflictException('Role name already in use'));
    });
  });

  it('finds an active role and its related permissions inside the tenant', async () => {
    prisma.role.findFirst.mockResolvedValue(role);

    await expect(
      service.findActiveWithPermissions(tenantId, roleId),
    ).resolves.toBe(role);
    expect(prisma.role.findFirst).toHaveBeenCalledWith({
      where: {
        id: roleId,
        tenantId,
        isActive: true,
      },
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    });
  });

  describe('findOneForTenant', () => {
    it('returns a role summary with sorted permissions scoped to the tenant', async () => {
      prisma.role.findFirst.mockResolvedValue({
        id: roleId,
        name: 'Operator',
        isActive: false,
        rolePermissions: [
          { permission: { resource: 'users', action: 'read' } },
          { permission: { resource: 'roles', action: 'read' } },
        ],
      });

      await expect(service.findOneForTenant(tenantId, roleId)).resolves.toEqual({
        id: roleId,
        name: 'Operator',
        isActive: false,
        permissions: ['roles:read', 'users:read'],
      });
      expect(prisma.role.findFirst).toHaveBeenCalledWith({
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
    });

    it('throws NotFoundException when missing or belonging to another tenant', async () => {
      prisma.role.findFirst.mockResolvedValue(null);

      await expect(service.findOneForTenant(tenantId, roleId)).rejects.toThrow(
        new NotFoundException('Role not found'),
      );
    });
  });

  it('does not return a role belonging to another tenant', async () => {
    const otherTenantId = 'af0a4a9b-d76e-4eb8-9ca2-28fd61eb31d4';
    prisma.role.findFirst.mockResolvedValue(null);

    await expect(
      service.findActiveWithPermissions(otherTenantId, roleId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.role.findFirst).toHaveBeenCalledWith({
      where: {
        id: roleId,
        tenantId: otherTenantId,
        isActive: true,
      },
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    });
  });

  it('does not return an inactive role', async () => {
    prisma.role.findFirst.mockResolvedValue(null);

    await expect(
      service.findActiveWithPermissions(tenantId, roleId),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    ['active', true],
    ['inactive', false],
  ] as const)(
    'lists %s tenant roles with the exact activity filter and safe shape',
    async (status, isActive) => {
    prisma.role.findMany.mockResolvedValue([
      {
        id: roleId,
        name: 'Administrator',
        isActive,
        rolePermissions: [
          { permission: { resource: 'users', action: 'write' } },
          { permission: { resource: 'roles', action: 'read' } },
        ],
      },
    ]);

    await expect(service.listForTenant(tenantId, { status })).resolves.toEqual([
      {
        id: roleId,
        name: 'Administrator',
        isActive,
        permissions: ['roles:read', 'users:write'],
      },
    ]);
    expect(prisma.role.findMany).toHaveBeenCalledWith({
      where: { tenantId, isActive },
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
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    },
  );

  it('lists all tenant roles without adding an isActive filter', async () => {
    prisma.role.findMany.mockResolvedValue([]);

    await expect(
      service.listForTenant(tenantId, { status: 'all' }),
    ).resolves.toEqual([]);
    expect(prisma.role.findMany).toHaveBeenCalledWith({
      where: { tenantId },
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
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  });

  it('lists active tenant role options with a minimal deterministic query', async () => {
    prisma.role.findMany.mockResolvedValue([
      { id: roleId, name: 'Administrator' },
    ]);

    await expect(service.findActiveOptionsForTenant(tenantId)).resolves.toEqual([
      { id: roleId, name: 'Administrator' },
    ]);
    expect(prisma.role.findMany).toHaveBeenCalledWith({
      where: { tenantId, isActive: true },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  });

  it('lists the global permission catalog with a stable ordered shape', async () => {
    const permissionId = '0c8d6bc2-ad06-4ec2-b164-b220f2e4cbe6';
    prisma.permission.findMany.mockResolvedValue([
      { id: permissionId, resource: 'roles', action: 'read' },
    ]);

    await expect(service.findAllPermissions()).resolves.toEqual([
      {
        id: permissionId,
        resource: 'roles',
        action: 'read',
        key: 'roles:read',
      },
    ]);
    expect(prisma.permission.findMany).toHaveBeenCalledWith({
      select: { id: true, resource: true, action: true },
      orderBy: [{ resource: 'asc' }, { action: 'asc' }, { id: 'asc' }],
    });
  });
});
