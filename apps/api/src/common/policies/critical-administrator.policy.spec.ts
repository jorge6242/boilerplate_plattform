import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  assertOtherCriticalUserExists,
  hasCriticalPermissions,
  runSerializableTransaction,
} from './critical-administrator.policy';

describe('critical administrator policy', () => {
  it('requires both exact write capabilities', () => {
    expect(
      hasCriticalPermissions([
        { resource: 'users', action: 'write' },
        { resource: 'roles', action: 'write' },
      ]),
    ).toBe(true);
    expect(
      hasCriticalPermissions([
        { resource: 'users', action: 'write' },
        { resource: 'roles', action: 'read' },
      ]),
    ).toBe(false);
  });

  it('finds alternatives only in the same tenant and excludes inactive users and roles', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'other-user' });
    const transaction = {
      user: { findFirst },
    } as unknown as Prisma.TransactionClient;

    await assertOtherCriticalUserExists(transaction, 'tenant-a', {
      userId: 'target-user',
    });

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-a',
        isActive: true,
        id: { not: 'target-user' },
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
  });

  it('fails with a stable conflict when no alternative exists', async () => {
    const transaction = {
      user: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as Prisma.TransactionClient;

    await expect(
      assertOtherCriticalUserExists(transaction, 'tenant-a', {
        roleId: 'critical-role',
      }),
    ).rejects.toEqual(
      new ConflictException('Tenant must retain an active administrator'),
    );
  });

  it('executes atomically at serializable isolation', async () => {
    const transaction = {} as Prisma.TransactionClient;
    const transactionMock = jest.fn(
      (operation: (client: Prisma.TransactionClient) => Promise<string>) =>
        operation(transaction),
    );
    const prisma = {
      $transaction: transactionMock,
    } as unknown as PrismaService;

    await expect(
      runSerializableTransaction(prisma, () => Promise.resolve('updated')),
    ).resolves.toBe('updated');
    expect(transactionMock).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });
});
