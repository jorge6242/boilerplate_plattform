import type {
  CreateRoleRequest,
  ListRolesQuery,
  PermissionCatalogItem,
  RoleListItem,
  UpdateRoleRequest,
} from '@platform/shared';
import { PERMISSION_KEY } from '../common/decorators/require-permission.decorator';
import type { AuthenticatedPrincipal } from '../auth/interfaces/authenticated-principal.interface';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

describe('RolesController', () => {
  const principal: AuthenticatedPrincipal = {
    id: '761fc264-7818-4fc0-9463-251554998c1c',
    sub: '761fc264-7818-4fc0-9463-251554998c1c',
    tenantId: 'f85762ac-4db5-46ef-93f8-c05db117a404',
    email: 'admin@example.com',
    role: 'Administrator',
    permissions: ['roles:read'],
  };
  const rolesService = {
    createForTenant: jest.fn(),
    findOneForTenant: jest.fn(),
    updateForTenant: jest.fn(),
    listForTenant: jest.fn(),
    findAllPermissions: jest.fn(),
  };
  const controller = new RolesController(
    rolesService as unknown as RolesService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a role only inside the authenticated tenant', async () => {
    const input: CreateRoleRequest = { name: 'Operator', permissionIds: [] };
    const created: RoleListItem = {
      id: 'f4d6d4ec-a050-417e-ab52-2d8aca015e93',
      name: 'Operator',
      isActive: true,
      permissions: [],
    };
    rolesService.createForTenant.mockResolvedValue(created);

    await expect(controller.create(principal, input)).resolves.toEqual(created);
    expect(rolesService.createForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      input,
    );
  });

  it('updates a role only inside the authenticated tenant', async () => {
    const roleId = 'f4d6d4ec-a050-417e-ab52-2d8aca015e93';
    const input: UpdateRoleRequest = {
      name: 'Operator',
      permissionIds: [],
      isActive: true,
    };
    const updated: RoleListItem = {
      id: roleId,
      name: 'Operator',
      isActive: true,
      permissions: [],
    };
    rolesService.updateForTenant.mockResolvedValue(updated);

    await expect(controller.update(roleId, principal, input)).resolves.toEqual(
      updated,
    );
    expect(rolesService.updateForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      roleId,
      input,
    );
  });

  it('passes the authenticated tenant to the role query', async () => {
    const query: ListRolesQuery = { status: 'inactive' };
    rolesService.listForTenant.mockResolvedValue([]);

    await expect(controller.findAll(principal, query)).resolves.toEqual([]);
    expect(rolesService.listForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      query,
    );
  });

  it('finds a single role scoped strictly to the authenticated tenant', async () => {
    const roleId = 'f4d6d4ec-a050-417e-ab52-2d8aca015e93';
    const found: RoleListItem = {
      id: roleId,
      name: 'Operator',
      isActive: true,
      permissions: ['users:read'],
    };
    rolesService.findOneForTenant.mockResolvedValue(found);

    await expect(controller.findOne(roleId, principal)).resolves.toEqual(found);
    expect(rolesService.findOneForTenant).toHaveBeenCalledWith(
      principal.tenantId,
      roleId,
    );
  });

  it('delegates permission catalog reads without accepting tenant input', async () => {
    const catalog: PermissionCatalogItem[] = [];
    rolesService.findAllPermissions.mockResolvedValue(catalog);

    await expect(controller.findAllPermissions()).resolves.toEqual(catalog);
    expect(rolesService.findAllPermissions).toHaveBeenCalledWith();
  });

  it.each(['findAll', 'findAllPermissions', 'findOne'] as const)(
    'requires roles:read on %s',
    (method) => {
      const handler = Object.getOwnPropertyDescriptor(
        RolesController.prototype,
        method,
      )?.value as object;

      expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('roles:read');
    },
  );

  it.each(['create', 'update'] as const)(
    'requires roles:write to %s roles',
    (method) => {
    const handler = Object.getOwnPropertyDescriptor(
      RolesController.prototype,
          method,
    )?.value as object;

    expect(Reflect.getMetadata(PERMISSION_KEY, handler)).toBe('roles:write');
    },
  );
});
