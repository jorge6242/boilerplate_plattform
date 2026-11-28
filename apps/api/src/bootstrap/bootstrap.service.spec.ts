import bcrypt from 'bcrypt';
import { PrismaService } from '../database/prisma.service';
import {
  BootstrapService,
  INITIAL_PERMISSIONS,
} from './bootstrap.service';

jest.mock('bcrypt', () => ({
  __esModule: true,
  default: {
    hash: jest.fn(),
  },
}));

describe('BootstrapService', () => {
  const config = {
    tenantSlug: 'acme-health',
    tenantName: 'Acme Health',
    adminEmail: 'admin@example.com',
    adminPassword: 'a-secure-password',
  };
  const tenant = { id: 'tenant-id', slug: config.tenantSlug };
  const role = { id: 'role-id' };
  const permissions = INITIAL_PERMISSIONS.map((permission) => ({
    id: `permission-${permission.resource}-${permission.action}`,
    ...permission,
  }));
  const transaction = {
    tenant: { upsert: jest.fn() },
    role: { upsert: jest.fn() },
    permission: { upsert: jest.fn() },
    rolePermission: { createMany: jest.fn() },
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn((callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
  };
  const hash = jest.mocked(bcrypt.hash);
  const service = new BootstrapService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    transaction.tenant.upsert.mockResolvedValue(tenant);
    transaction.role.upsert.mockResolvedValue(role);
    transaction.permission.upsert.mockImplementation(
      ({ create }: { create: { resource: string; action: string } }) =>
        Promise.resolve({
          id: `permission-${create.resource}-${create.action}`,
          ...create,
        }),
    );
    transaction.rolePermission.createMany.mockResolvedValue({ count: 4 });
    transaction.user.findUnique.mockResolvedValue(null);
    transaction.user.findFirst.mockResolvedValue({ id: 'existing-user-id' });
    transaction.user.create.mockResolvedValue({ id: 'user-id' });
    transaction.user.update.mockResolvedValue({ id: 'user-id' });
    hash.mockResolvedValue('secure-hash' as never);
  });

  it('creates the tenant, admin role, explicit permissions, and admin atomically', async () => {
    await expect(service.run(config)).resolves.toEqual({
      tenantSlug: config.tenantSlug,
      adminEmail: config.adminEmail,
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(transaction.tenant.upsert).toHaveBeenCalledWith({
      where: { slug: config.tenantSlug },
      create: { slug: config.tenantSlug, name: config.tenantName },
      update: { name: config.tenantName, isActive: true },
    });
    expect(transaction.role.upsert).toHaveBeenCalledWith({
      where: { tenantId_name: { tenantId: tenant.id, name: 'admin' } },
      create: { tenantId: tenant.id, name: 'admin' },
      update: { isActive: true },
    });
    expect(transaction.permission.upsert).toHaveBeenCalledTimes(4);
    expect(transaction.rolePermission.createMany).toHaveBeenCalledWith({
      data: permissions.map((permission) => ({
        roleId: role.id,
        permissionId: permission.id,
      })),
      skipDuplicates: true,
    });
    expect(hash).toHaveBeenCalledWith(config.adminPassword, 12);
    expect(transaction.user.create).toHaveBeenCalledWith({
      data: {
        tenantId: tenant.id,
        roleId: role.id,
        email: config.adminEmail,
        passwordHash: 'secure-hash',
      },
    });
  });

  it('is idempotent and does not rehash or overwrite an existing password', async () => {
    transaction.user.findUnique.mockResolvedValue({
      id: 'existing-user-id',
      tenantId: tenant.id,
    });

    await service.run(config);
    await service.run(config);

    expect(hash).not.toHaveBeenCalled();
    expect(transaction.user.create).not.toHaveBeenCalled();
    expect(transaction.user.update).toHaveBeenCalledTimes(2);
    expect(transaction.user.update).toHaveBeenLastCalledWith({
      where: { id: 'existing-user-id' },
      data: { roleId: role.id, isActive: true },
    });
  });

  it('resets only the configured admin password within the configured tenant', async () => {
    await service.resetAdminPassword(config);

    expect(hash).toHaveBeenCalledWith(config.adminPassword, 12);
    expect(transaction.user.findFirst).toHaveBeenCalledWith({
      where: {
        email: config.adminEmail,
        tenant: { slug: config.tenantSlug },
        role: { name: 'admin' },
      },
      select: { id: true },
    });
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'existing-user-id' },
      data: { passwordHash: 'secure-hash' },
    });
  });

  it('does not update a user when the configured tenant admin is missing', async () => {
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(service.resetAdminPassword(config)).rejects.toThrow(
      'Bootstrap admin not found for the configured tenant',
    );
    expect(transaction.user.update).not.toHaveBeenCalled();
  });

  it('awaits asynchronous password hashing before creating the admin', async () => {
    let resolveHash: ((hash: string) => void) | undefined;
    hash.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveHash = resolve;
        }) as never,
    );

    const bootstrap = service.run(config);
    await new Promise<void>((resolve) => setImmediate(resolve));

    expect(transaction.user.create).not.toHaveBeenCalled();
    expect(resolveHash).toBeDefined();
    resolveHash?.('secure-hash');
    await bootstrap;
    expect(transaction.user.create).toHaveBeenCalledTimes(1);
  });

  it('aborts when the globally unique email belongs to another tenant', async () => {
    transaction.user.findUnique.mockResolvedValue({
      id: 'other-user-id',
      tenantId: 'other-tenant-id',
    });

    await expect(service.run(config)).rejects.toThrow(
      'already belongs to another tenant',
    );
    expect(hash).not.toHaveBeenCalled();
    expect(transaction.user.create).not.toHaveBeenCalled();
    expect(transaction.user.update).not.toHaveBeenCalled();
  });
});
