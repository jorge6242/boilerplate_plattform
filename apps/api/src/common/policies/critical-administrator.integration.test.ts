import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  assertOtherCriticalUserExists,
  CONCURRENT_UPDATE_CONFLICT_MESSAGE,
  criticalRoleRelationFilter,
  runSerializableTransaction,
} from './critical-administrator.policy';

const CRITICAL_PERMISSIONS = [
  { resource: 'users', action: 'write' },
  { resource: 'roles', action: 'write' },
];

describe('critical administrator policy with PostgreSQL', () => {
  let prisma: PrismaService;
  let fixture: { tenantId: string; administratorIds: string[] } | undefined;

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    const suffix = randomUUID();
    const tenant = await prisma.tenant.create({
      data: { slug: `serializable-${suffix}`, name: 'Serializable test' },
    });
    fixture = { tenantId: tenant.id, administratorIds: [] };
    const permissions = await Promise.all(
      CRITICAL_PERMISSIONS.map(({ resource, action }) =>
        prisma.permission.upsert({
          where: { resource_action: { resource, action } },
          create: { resource, action },
          update: {},
        }),
      ),
    );
    const role = await prisma.role.create({
      data: {
        tenantId: tenant.id,
        name: `Critical ${suffix}`,
        rolePermissions: {
          create: permissions.map(({ id }) => ({ permissionId: id })),
        },
      },
    });
    const administrators = await Promise.all(
      [0, 1].map((index) =>
        prisma.user.create({
          data: {
            tenantId: tenant.id,
            roleId: role.id,
            email: `admin-${index}-${suffix}@example.test`,
            passwordHash: 'integration-test-hash',
          },
        }),
      ),
    );

    fixture = {
      tenantId: tenant.id,
      administratorIds: administrators.map(({ id }) => id),
    };
  }, 15_000);

  afterAll(async () => {
    try {
      if (fixture) {
        await prisma.user.deleteMany({ where: { tenantId: fixture.tenantId } });
        await prisma.rolePermission.deleteMany({
          where: { role: { tenantId: fixture.tenantId } },
        });
        await prisma.role.deleteMany({ where: { tenantId: fixture.tenantId } });
        await prisma.tenant.delete({ where: { id: fixture.tenantId } });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it(
    'aborts one of two concurrent attempts to deactivate the last administrators',
    async () => {
      if (!fixture) {
        throw new Error('PostgreSQL fixture was not initialized');
      }
      const { tenantId, administratorIds } = fixture;

      const waitForBothReads = createBarrier(2);
      const outcomes = await Promise.allSettled(
        administratorIds.map((userId) =>
          runSerializableTransaction(prisma, async (transaction) => {
            await assertOtherCriticalUserExists(transaction, tenantId, {
              userId,
            });
            await waitForBothReads();
            await transaction.user.update({
              where: { id: userId },
              data: { isActive: false },
            });
          }),
        ),
      );
      const succeeded = outcomes.filter(
        (outcome) => outcome.status === 'fulfilled',
      );
      const rejected = outcomes.filter(
        (outcome): outcome is PromiseRejectedResult =>
          outcome.status === 'rejected',
      );

      expect(succeeded).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      if (!(rejected[0].reason instanceof ConflictException)) {
        throw new Error('Expected the serializable conflict to be translated');
      }
      expect(rejected[0].reason.message).toBe(
        CONCURRENT_UPDATE_CONFLICT_MESSAGE,
      );

      const remainingAdministrators = await prisma.user.findMany({
        where: {
          tenantId,
          isActive: true,
          role: criticalRoleRelationFilter(),
        },
        select: { id: true },
      });
      expect(remainingAdministrators).toHaveLength(1);
    },
    15_000,
  );
});

function createBarrier(participants: number): () => Promise<void> {
  let arrived = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  return async () => {
    arrived += 1;
    if (arrived === participants) {
      release();
    }
    await gate;
  };
}
