import bcrypt from 'bcrypt';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreatedUser,
  CreateUserInput,
  ListedUser,
  PaginatedUsers,
  UpdatedUser,
  UpdateUserRequest,
} from '@platform/shared';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  assertOtherCriticalUserExists,
  hasCriticalPermissions,
  runSerializableTransaction,
} from '../common/policies/critical-administrator.policy';
import {
  type ListUsersQueryDto,
  UserStatusFilter,
} from './dto/list-users-query.dto';

export type {
  CreatedUser,
  CreateUserInput,
  ListedUser,
  PaginatedUsers,
  UpdatedUser,
} from '@platform/shared';
export type UpdateUserInput = UpdateUserRequest;

const authenticationUser = Prisma.validator<Prisma.UserDefaultArgs>()({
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

export type AuthenticationUser = Prisma.UserGetPayload<
  typeof authenticationUser
>;

const sessionIdentity = Prisma.validator<Prisma.UserDefaultArgs>()({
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

export type SessionIdentity = Prisma.UserGetPayload<typeof sessionIdentity>;

const createdUser = Prisma.validator<Prisma.UserDefaultArgs>()({
  select: {
    id: true,
    email: true,
    isActive: true,
    role: { select: { id: true, name: true } },
  },
});

const listedUser = Prisma.validator<Prisma.UserDefaultArgs>()({
  select: {
    id: true,
    email: true,
    isActive: true,
    role: { select: { id: true, name: true } },
  },
});

const BCRYPT_ROUNDS = 12;
const EMAIL_CONFLICT_MESSAGE = 'Email already in use';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listForTenant(
    tenantId: string,
    query: ListUsersQueryDto,
  ): Promise<PaginatedUsers> {
    const where = this.buildListWhere(tenantId, query);
    const skip = (query.page - 1) * query.pageSize;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: listedUser.select,
        orderBy: [{ email: 'asc' }, { id: 'asc' }],
        skip,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async findOneForTenant(
    tenantId: string,
    userId: string,
  ): Promise<ListedUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId },
      select: listedUser.select,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async createForTenant(
    tenantId: string,
    input: CreateUserInput,
  ): Promise<CreatedUser> {
    const email = input.email.trim().toLowerCase();
    await this.assertActiveRole(tenantId, input.roleId);
    await this.assertEmailAvailable(email);
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

    return this.createUser({ tenantId, input, email, passwordHash });
  }

  async updateForTenant(
    actorTenantId: string,
    actorUserId: string,
    targetUserId: string,
    input: UpdateUserInput,
  ): Promise<UpdatedUser> {
    this.assertUpdateInput(actorUserId, targetUserId, input);

    return runSerializableTransaction(this.prisma, async (transaction) => {
      const target = await this.findTargetUser(
        transaction,
        actorTenantId,
        targetUserId,
      );

      let nextRoleIsCritical = this.isCriticalRole(target.role);

      if (input.roleId !== undefined) {
        const nextRole = await this.findTransactionRole(
          transaction,
          actorTenantId,
          input.roleId,
        );
        nextRoleIsCritical = this.isCriticalRole(nextRole);
      }

      await this.assertPreservesAdministrator(
        transaction,
        actorTenantId,
        targetUserId,
        target,
        input,
        nextRoleIsCritical,
      );

      return transaction.user.update({
        where: { id: targetUserId },
        data: input,
        select: createdUser.select,
      });
    });
  }

  async findActiveById(tenantId: string, userId: string): Promise<User> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
        isActive: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  findActiveForAuthenticationByEmail(
    email: string,
  ): Promise<AuthenticationUser | null> {
    return this.prisma.user.findFirst({
      where: {
        email,
        isActive: true,
        tenant: { isActive: true },
        role: { isActive: true },
      },
      select: authenticationUser.select,
    });
  }

  // Trust boundary: the signed, globally unique subject derives tenant context.
  findActiveSessionIdentityBySignedSubject(
    userId: string,
  ): Promise<SessionIdentity | null> {
    return this.prisma.user.findFirst({
      where: {
        id: userId,
        isActive: true,
        tenant: { isActive: true },
        role: { isActive: true },
      },
      select: sessionIdentity.select,
    });
  }

  private buildListWhere(
    tenantId: string,
    query: ListUsersQueryDto,
  ): Prisma.UserWhereInput {
    const where: Prisma.UserWhereInput = { tenantId };

    if (query.status !== UserStatusFilter.ALL) {
      where.isActive = query.status === UserStatusFilter.ACTIVE;
    }

    if (query.search) {
      where.email = { contains: query.search, mode: 'insensitive' };
    }

    return where;
  }

  private async assertActiveRole(
    tenantId: string,
    roleId: string,
  ): Promise<void> {
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId, isActive: true },
      select: { id: true },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }
  }

  private assertUpdateInput(
    actorUserId: string,
    targetUserId: string,
    input: UpdateUserInput,
  ): void {
    if (input.roleId === undefined && input.isActive === undefined) {
      throw new BadRequestException('At least one update field is required');
    }

    if (targetUserId === actorUserId && input.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own user');
    }
  }

  private async findTargetUser(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    userId: string,
  ): Promise<{
    id: string;
    isActive: boolean;
    roleId: string;
    role: {
      isActive: boolean;
      rolePermissions: { permission: { resource: string; action: string } }[];
    };
  }> {
    const target = await transaction.user.findFirst({
      where: { id: userId, tenantId },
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

    if (!target) {
      throw new NotFoundException('User not found');
    }

    return target;
  }

  private async findTransactionRole(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    roleId: string,
  ): Promise<{
    id: string;
    isActive: boolean;
    rolePermissions: { permission: { resource: string; action: string } }[];
  }> {
    const role = await transaction.role.findFirst({
      where: { id: roleId, tenantId, isActive: true },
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

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    return role;
  }

  private async assertPreservesAdministrator(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    targetUserId: string,
    target: {
      isActive: boolean;
      role: {
        isActive: boolean;
        rolePermissions: { permission: { resource: string; action: string } }[];
      };
    },
    input: UpdateUserInput,
    nextRoleIsCritical: boolean,
  ): Promise<void> {
    const currentlyCritical = target.isActive && this.isCriticalRole(target.role);
    const remainsActive = input.isActive ?? target.isActive;

    if (!currentlyCritical || (remainsActive && nextRoleIsCritical)) {
      return;
    }

    await assertOtherCriticalUserExists(transaction, tenantId, {
      userId: targetUserId,
    });
  }

  private isCriticalRole(role: {
    isActive: boolean;
    rolePermissions: { permission: { resource: string; action: string } }[];
  }): boolean {
    return (
      role.isActive &&
      hasCriticalPermissions(
        role.rolePermissions.map(({ permission }) => permission),
      )
    );
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(EMAIL_CONFLICT_MESSAGE);
    }
  }

  private async createUser(command: {
    tenantId: string;
    input: CreateUserInput;
    email: string;
    passwordHash: string;
  }): Promise<CreatedUser> {
    try {
      return await this.prisma.user.create({
        data: {
          tenantId: command.tenantId,
          roleId: command.input.roleId,
          email: command.email,
          passwordHash: command.passwordHash,
        },
        select: createdUser.select,
      });
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(EMAIL_CONFLICT_MESSAGE);
      }

      throw error;
    }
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
