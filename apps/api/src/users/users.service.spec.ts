import bcrypt from 'bcrypt';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { UserStatusFilter } from './dto/list-users-query.dto';
import { UsersService } from './users.service';

jest.mock('bcrypt', () => ({
  __esModule: true,
  default: { hash: jest.fn() },
}));

describe('UsersService', () => {
  const user = {
    id: '761fc264-7818-4fc0-9463-251554998c1c',
    tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
    email: 'user@example.com',
    passwordHash: 'hashed-password',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const prisma = {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
    role: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const hash = jest.mocked(bcrypt.hash);
  const service = new UsersService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    hash.mockResolvedValue('secure-hash' as never);
  });

  describe('listForTenant', () => {
    const listedUsers = [
      {
        id: user.id,
        email: user.email,
        isActive: true,
        role: { id: 'b23ca335-9702-46d8-8a50-02453964b9ce', name: 'Admin' },
      },
    ];

    beforeEach(() => {
      prisma.user.findMany.mockReturnValue('items-query');
      prisma.user.count.mockReturnValue('count-query');
      prisma.$transaction.mockResolvedValue([listedUsers, 21]);
    });

    it('queries and counts only active users in the authenticated tenant', async () => {
      await expect(
        service.listForTenant(user.tenantId, {
          page: 2,
          pageSize: 20,
          status: UserStatusFilter.ACTIVE,
        }),
      ).resolves.toEqual({
        items: listedUsers,
        pagination: { page: 2, pageSize: 20, total: 21, totalPages: 2 },
      });

      const where = { tenantId: user.tenantId, isActive: true };
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where,
        select: {
          id: true,
          email: true,
          isActive: true,
          role: { select: { id: true, name: true } },
        },
        orderBy: [{ email: 'asc' }, { id: 'asc' }],
        skip: 20,
        take: 20,
      });
      expect(prisma.user.count).toHaveBeenCalledWith({ where });
      expect(prisma.$transaction).toHaveBeenCalledWith([
        'items-query',
        'count-query',
      ]);
      expect(listedUsers[0]).not.toHaveProperty('passwordHash');
      expect(listedUsers[0]).not.toHaveProperty('tenantId');
    });

    it.each([
      [UserStatusFilter.INACTIVE, { tenantId: user.tenantId, isActive: false }],
      [UserStatusFilter.ALL, { tenantId: user.tenantId }],
    ])('applies the %s status filter in both database queries', async (status, where) => {
      await service.listForTenant(user.tenantId, { page: 1, pageSize: 20, status });

      expect(prisma.user.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
      expect(prisma.user.count).toHaveBeenCalledWith({ where });
    });

    it('applies a case-insensitive email search in the database', async () => {
      await service.listForTenant(user.tenantId, {
        page: 1,
        pageSize: 10,
        status: UserStatusFilter.ALL,
        search: 'Ada',
      });

      const where = {
        tenantId: user.tenantId,
        email: { contains: 'Ada', mode: 'insensitive' },
      };
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(prisma.user.count).toHaveBeenCalledWith({ where });
    });

    it('returns zero total pages when no users match', async () => {
      prisma.$transaction.mockResolvedValue([[], 0]);

      await expect(
        service.listForTenant(user.tenantId, {
          page: 1,
          pageSize: 20,
          status: UserStatusFilter.ACTIVE,
        }),
      ).resolves.toEqual({
        items: [],
        pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
      });
    });
  });

  describe('findOneForTenant', () => {
    const safeUser = {
      id: user.id,
      email: user.email,
      isActive: true,
      role: { id: 'b23ca335-9702-46d8-8a50-02453964b9ce', name: 'Admin' },
    };

    it('returns safe user fields scoped strictly to the tenant', async () => {
      prisma.user.findFirst.mockResolvedValue(safeUser);

      await expect(
        service.findOneForTenant(user.tenantId, user.id),
      ).resolves.toEqual(safeUser);

      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { id: user.id, tenantId: user.tenantId },
        select: {
          id: true,
          email: true,
          isActive: true,
          role: { select: { id: true, name: true } },
        },
      });
    });

    it('throws NotFoundException when missing or belonging to another tenant', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.findOneForTenant(user.tenantId, user.id),
      ).rejects.toThrow(new NotFoundException('User not found'));
    });
  });

  describe('createForTenant', () => {
    const input = {
      email: '  NEW.User@Example.COM ',
      password: 'long-password',
      roleId: 'b23ca335-9702-46d8-8a50-02453964b9ce',
    };
    const safeUser = {
      id: user.id,
      email: 'new.user@example.com',
      isActive: true,
      role: { id: input.roleId, name: 'Operator' },
    };

    beforeEach(() => {
      prisma.role.findFirst.mockResolvedValue({ id: input.roleId });
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(safeUser);
    });

    it('normalizes email, validates the active same-tenant role, hashes asynchronously, and returns only safe fields', async () => {
      await expect(
        service.createForTenant(user.tenantId, input),
      ).resolves.toEqual(safeUser);

      expect(prisma.role.findFirst).toHaveBeenCalledWith({
        where: { id: input.roleId, tenantId: user.tenantId, isActive: true },
        select: { id: true },
      });
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: safeUser.email },
        select: { id: true },
      });
      expect(hash).toHaveBeenCalledWith(input.password, 12);
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          tenantId: user.tenantId,
          roleId: input.roleId,
          email: safeUser.email,
          passwordHash: 'secure-hash',
        },
        select: {
          id: true,
          email: true,
          isActive: true,
          role: { select: { id: true, name: true } },
        },
      });
      expect(safeUser).not.toHaveProperty('passwordHash');
    });

    it('rejects an absent, inactive, or cross-tenant role without revealing why', async () => {
      prisma.role.findFirst.mockResolvedValue(null);

      await expect(
        service.createForTenant(user.tenantId, input),
      ).rejects.toEqual(new NotFoundException('Role not found'));
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(hash).not.toHaveBeenCalled();
    });

    it('rejects an existing global email with a stable generic conflict', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-id' });

      await expect(
        service.createForTenant(user.tenantId, input),
      ).rejects.toEqual(new ConflictException('Email already in use'));
      expect(hash).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('translates a unique-email race into the same stable conflict', async () => {
      const uniqueError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: '6.0.0', meta: { target: ['email'] } },
      );
      prisma.user.create.mockRejectedValue(uniqueError);

      await expect(
        service.createForTenant(user.tenantId, input),
      ).rejects.toEqual(new ConflictException('Email already in use'));
    });

    it('does not create before asynchronous password hashing resolves', async () => {
      let resolveHash: ((value: string) => void) | undefined;
      hash.mockImplementation(
        () =>
          new Promise<string>((resolve) => {
            resolveHash = resolve;
          }) as never,
      );

      const creation = service.createForTenant(user.tenantId, input);
      await new Promise<void>((resolve) => setImmediate(resolve));

      expect(prisma.user.create).not.toHaveBeenCalled();
      resolveHash?.('secure-hash');
      await creation;
      expect(prisma.user.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateForTenant', () => {
    const actorId = 'f4ae3354-b40a-4bad-b53f-858bab28c082';
    const targetId = user.id;
    const roleId = 'b23ca335-9702-46d8-8a50-02453964b9ce';
    const updatedUser = {
      id: targetId,
      email: user.email,
      isActive: false,
      role: { id: roleId, name: 'Operator' },
    };

    beforeEach(() => {
      prisma.$transaction.mockImplementation(
        (operation: unknown): Promise<unknown> => {
        if (typeof operation === 'function') {
            const transaction = operation as (
              client: Prisma.TransactionClient,
            ) => Promise<unknown>;

            return transaction(prisma as unknown as Prisma.TransactionClient);
        }

          return Promise.resolve(operation);
        },
      );
      prisma.user.findFirst.mockResolvedValue({
        id: targetId,
        isActive: true,
        roleId,
        role: {
          isActive: true,
          rolePermissions: [],
        },
      });
      prisma.role.findFirst.mockResolvedValue({ id: roleId });
      prisma.user.update.mockResolvedValue(updatedUser);
    });

    it('updates a same-tenant user atomically and returns only safe fields', async () => {
      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, {
          roleId,
          isActive: false,
        }),
      ).resolves.toEqual(updatedUser);

      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { id: targetId, tenantId: user.tenantId },
        select: {
          id: true,
          isActive: true,
          roleId: true,
          role: {
            select: {
              isActive: true,
              rolePermissions: {
                select: {
                  permission: { select: { resource: true, action: true } },
                },
              },
            },
          },
        },
      });
      expect(prisma.role.findFirst).toHaveBeenCalledWith({
        where: { id: roleId, tenantId: user.tenantId, isActive: true },
        select: {
          id: true,
          isActive: true,
          rolePermissions: {
            select: {
              permission: { select: { resource: true, action: true } },
            },
          },
        },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: targetId },
        data: { roleId, isActive: false },
        select: {
          id: true,
          email: true,
          isActive: true,
          role: { select: { id: true, name: true } },
        },
      });
      expect(updatedUser).not.toHaveProperty('tenantId');
      expect(updatedUser).not.toHaveProperty('passwordHash');
    });

    it('hides whether a target is absent or belongs to another tenant', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, {
          isActive: true,
        }),
      ).rejects.toEqual(new NotFoundException('User not found'));
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects an absent, inactive, or cross-tenant role generically', async () => {
      prisma.role.findFirst.mockResolvedValue(null);

      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, { roleId }),
      ).rejects.toEqual(new NotFoundException('Role not found'));
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('prevents an actor from deactivating itself', async () => {
      await expect(
        service.updateForTenant(user.tenantId, targetId, targetId, {
          isActive: false,
        }),
      ).rejects.toEqual(
        new BadRequestException('You cannot deactivate your own user'),
      );
      expect(prisma.user.findFirst).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects an empty update with a stable bad request', async () => {
      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, {}),
      ).rejects.toEqual(
        new BadRequestException('At least one update field is required'),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('blocks changing the last active critical user to a non-critical role', async () => {
      prisma.user.findFirst
        .mockResolvedValueOnce({
          id: targetId,
          isActive: true,
          roleId: 'critical-role',
          role: {
            isActive: true,
            rolePermissions: [
              { permission: { resource: 'users', action: 'write' } },
              { permission: { resource: 'roles', action: 'write' } },
            ],
          },
        })
        .mockResolvedValueOnce(null);
      prisma.role.findFirst.mockResolvedValue({
        id: roleId,
        isActive: true,
        rolePermissions: [],
      });

      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, { roleId }),
      ).rejects.toEqual(
        new ConflictException('Tenant must retain an active administrator'),
      );

      expect(prisma.user.findFirst).toHaveBeenLastCalledWith({
        where: {
          tenantId: user.tenantId,
          isActive: true,
          id: { not: targetId },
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
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('blocks another actor from deactivating the last active critical user', async () => {
      prisma.user.findFirst
        .mockResolvedValueOnce({
          id: targetId,
          isActive: true,
          roleId: 'critical-role',
          role: {
            isActive: true,
            rolePermissions: [
              { permission: { resource: 'users', action: 'write' } },
              { permission: { resource: 'roles', action: 'write' } },
            ],
          },
        })
        .mockResolvedValueOnce(null);

      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, {
          isActive: false,
        }),
      ).rejects.toEqual(
        new ConflictException('Tenant must retain an active administrator'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('allows removing critical capability when another active critical user exists', async () => {
      prisma.user.findFirst
        .mockResolvedValueOnce({
          id: targetId,
          isActive: true,
          roleId: 'critical-role',
          role: {
            isActive: true,
            rolePermissions: [
              { permission: { resource: 'users', action: 'write' } },
              { permission: { resource: 'roles', action: 'write' } },
            ],
          },
        })
        .mockResolvedValueOnce({ id: 'other-critical-user' });
      prisma.role.findFirst.mockResolvedValue({
        id: roleId,
        isActive: true,
        rolePermissions: [],
      });

      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, { roleId }),
      ).resolves.toEqual(updatedUser);
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });

    it('does not run the administrator-preservation query for a non-critical target', async () => {
      await service.updateForTenant(user.tenantId, actorId, targetId, {
        isActive: false,
      });

      expect(prisma.user.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });

    it('runs the update in a serializable transaction', async () => {
      await service.updateForTenant(user.tenantId, actorId, targetId, {
        isActive: true,
      });

      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    });

    it('translates an exhausted serialization conflict to a stable conflict', async () => {
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Write conflict', {
          code: 'P2034',
          clientVersion: '6.0.0',
        }),
      );

      await expect(
        service.updateForTenant(user.tenantId, actorId, targetId, {
          isActive: true,
        }),
      ).rejects.toEqual(
        new ConflictException('Concurrent update conflict; please retry'),
      );
    });
  });

  it('finds only an active user belonging to the authenticated tenant', async () => {
    prisma.user.findFirst.mockResolvedValue(user);

    await expect(service.findActiveById(user.tenantId, user.id)).resolves.toBe(
      user,
    );
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        id: user.id,
        tenantId: user.tenantId,
        isActive: true,
      },
    });
  });

  it('does not return a user absent from the tenant scope', async () => {
    const otherTenantId = 'af0a4a9b-d76e-4eb8-9ca2-28fd61eb31d4';
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.findActiveById(otherTenantId, user.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        id: user.id,
        tenantId: otherTenantId,
        isActive: true,
      },
    });
  });

  it('finds authentication data only for an active user, tenant, and role', async () => {
    const authenticationUser = {
      ...user,
      roleId: 'b23ca335-9702-46d8-8a50-02453964b9ce',
      tenant: { isActive: true },
      role: {
        name: 'admin',
        isActive: true,
        rolePermissions: [
          {
            permission: {
              resource: 'users',
              action: 'read',
            },
          },
        ],
      },
    };
    prisma.user.findFirst.mockResolvedValue(authenticationUser);

    await expect(
      service.findActiveForAuthenticationByEmail(user.email),
    ).resolves.toBe(authenticationUser);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        email: user.email,
        isActive: true,
        tenant: { isActive: true },
        role: { isActive: true },
      },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        role: {
          select: {
            name: true,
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
        },
      },
    });
  });

  it('returns null when no active authentication identity matches', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.findActiveForAuthenticationByEmail(user.email),
    ).resolves.toBeNull();
  });

  it('derives an active session identity from the globally unique signed subject', async () => {
    const sessionIdentity = {
      id: user.id,
      tenantId: user.tenantId,
      email: user.email,
      role: {
        name: 'admin',
        rolePermissions: [
          { permission: { resource: 'users', action: 'read' } },
        ],
      },
    };
    prisma.user.findFirst.mockResolvedValue(sessionIdentity);

    await expect(
      service.findActiveSessionIdentityBySignedSubject(user.id),
    ).resolves.toBe(sessionIdentity);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        id: user.id,
        isActive: true,
        tenant: { isActive: true },
        role: { isActive: true },
      },
      select: {
        id: true,
        tenantId: true,
        email: true,
        role: {
          select: {
            name: true,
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
        },
      },
    });
  });

  it('does not derive a session for an inactive user, tenant, or role', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(
      service.findActiveSessionIdentityBySignedSubject(user.id),
    ).resolves.toBeNull();
  });
});
