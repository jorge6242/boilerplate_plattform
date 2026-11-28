import type {
  CreateUserRequest,
  PaginatedUsers,
  RoleOption,
  UpdateUserRequest,
  UserSummary,
} from '@platform/shared';
import type { AuthenticatedPrincipal } from '../auth/interfaces/authenticated-principal.interface';
import { PERMISSION_KEY } from '../common/decorators/require-permission.decorator';
import type { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto, UserStatusFilter } from './dto/list-users-query.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import { RolesService } from '../roles/roles.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  const principal: AuthenticatedPrincipal = {
    id: '761fc264-7818-4fc0-9463-251554998c1c',
    sub: '761fc264-7818-4fc0-9463-251554998c1c',
    tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
    email: 'admin@example.com',
    role: 'Administrator',
    permissions: ['users:read', 'users:write'],
  };
  const input: CreateUserDto & CreateUserRequest = {
    email: 'new@example.com',
    password: 'long-password',
    roleId: 'b23ca335-9702-46d8-8a50-02453964b9ce',
  };
  const safeUser: UserSummary = {
    id: '9ec9e919-fce7-48dd-86b5-7fbe15739a01',
    email: input.email,
    isActive: true,
    role: { id: input.roleId, name: 'Operator' },
  };
  const usersService = {
    createForTenant: jest.fn(),
    findOneForTenant: jest.fn(),
    listForTenant: jest.fn(),
    updateForTenant: jest.fn(),
  };
  const rolesService = {
    findActiveOptionsForTenant: jest.fn(),
  };
  const controller = new UsersController(
    usersService as unknown as UsersService,
    rolesService as unknown as RolesService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lists users using only the authenticated principal tenant', async () => {
    const query: ListUsersQueryDto = {
      page: 1,
      pageSize: 20,
      status: UserStatusFilter.ACTIVE,
    };
    const result: PaginatedUsers = {
      items: [safeUser],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    };
    usersService.listForTenant.mockResolvedValue(result);

    await expect(controller.list(principal, query)).resolves.toEqual(result);
    expect(usersService.listForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      query,
    );
  });

  it('requires users:read to list users', () => {
    const handler = Object.getOwnPropertyDescriptor(
      UsersController.prototype,
      'list',
    )?.value as object;

    expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('users:read');
  });

  it('lists minimal role options using only the authenticated tenant', async () => {
    const options: RoleOption[] = [{ id: input.roleId, name: 'Operator' }];
    rolesService.findActiveOptionsForTenant.mockResolvedValue(options);

    await expect(controller.listRoleOptions(principal)).resolves.toEqual(options);
    expect(rolesService.findActiveOptionsForTenant).toHaveBeenCalledWith(
      principal.tenantId,
    );
  });

  it('requires users:write to list role options', () => {
    const handler = Object.getOwnPropertyDescriptor(
      UsersController.prototype,
      'listRoleOptions',
    )?.value as object;

    expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('users:write');
  });

  it('finds a single user using only the authenticated principal tenant', async () => {
    usersService.findOneForTenant.mockResolvedValue(safeUser);

    await expect(controller.findOne(safeUser.id, principal)).resolves.toEqual(
      safeUser,
    );
    expect(usersService.findOneForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      safeUser.id,
    );
  });

  it('requires users:read to find a single user', () => {
    const handler = Object.getOwnPropertyDescriptor(
      UsersController.prototype,
      'findOne',
    )?.value as object;

    expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('users:read');
  });

  it('derives tenant exclusively from the authenticated principal', async () => {
    usersService.createForTenant.mockResolvedValue(safeUser);

    await expect(controller.create(principal, input)).resolves.toEqual(safeUser);
    expect(usersService.createForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      input,
    );
  });

  it('requires users:write', () => {
    const handler = Object.getOwnPropertyDescriptor(
      UsersController.prototype,
      'create',
    )?.value as object;

    expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('users:write');
  });

  it('updates using tenant and actor identity only from the principal', async () => {
    const update: UpdateUserDto & UpdateUserRequest = { isActive: false };
    usersService.updateForTenant.mockResolvedValue({
      ...safeUser,
      isActive: false,
    });

    await controller.update(safeUser.id, principal, update);

    expect(usersService.updateForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      principal.id,
      safeUser.id,
      update,
    );
  });

  it('requires users:write to update users', () => {
    const handler = Object.getOwnPropertyDescriptor(
      UsersController.prototype,
      'update',
    )?.value as object;

    expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('users:write');
  });
});
